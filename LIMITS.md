# Pari 0.19  /  Limits of self-validation

Open **Pari-0.22.html** in a modern desktop browser. It runs offline. Read **Pari-0.19-Guide.pdf** for the eight-page walkthrough and **START-HERE.txt** for a short route through the experiments. The earlier workspaces are available in the same file.

## What has been implemented

Pari treats a limit as a claim that needs its own evidence. The new workspace supplies six ways to inspect such a claim.

| Question | Evidence that can justify an answer |
|---|---|
| Can the rules prove this literal? | A finite derivation, or a closed set containing the facts and omitting the literal |
| Could a more expressive proof rule settle it? | A proof in every branch, a countermodel, or the exact search scope that failed |
| Could all checks agree on the wrong submission? | A specific altered submission, the affected reference and each check's response |
| Can a judgement certify itself? | Grounded steps, simultaneous solutions, or a conflicting subset with removal witnesses |
| Can a procedure always answer? | A conditional self-application argument with a contradicting behaviour for each answer |
| Can the question even be stated with these predicates? | A definition checked on all worlds, or two worlds agreeing on every predicate while disagreeing on the target |

A proof system, a panel of validators, a network of verdicts, a decision contract and a language are distinct inputs. The proof challenge always uses the current proof system. The other editors are independent until you transfer results. Changing a separate editor cannot retroactively change the physical interpretation or supply a premise to the proof.

**What remains external.** A user chooses the intended question, the class of possible worlds, the original evidence, the meaning of each symbol and the diagnostic task. The program uses finite sets, ordinary binary logic for its model checks, a specific partial logic for local evaluation and a fixed set of permitted extensions. None of the checks can establish by itself that these choices describe reality. They can locate a premise, show how an outcome depends on it, and demonstrate what remains open without it.

## Reproduce the central results

Use a recent Node.js release from the extracted Pari-0.19 directory. Run `node engine/test.js` for the full suite. Save the following block as demo.js beside the engine directory and run `node demo.js` for the short exercise. No package installation is needed.

```js
const assert = require('node:assert/strict')
const fs = require('node:fs')
const {Limit19: K, Proof19: P, Sign19: G, Audit19: A,
       Scope19: S, Reflect19: R, Diagonal19: D} = require('./engine/pari.js')
const d = K.run(K.sample())
assert.equal(d.proof.actualTruth, true)
assert.deepEqual(d.proof.models, ['01','11'])
assert.deepEqual(d.proof.closure, [])
assert.deepEqual(d.proof.meta.split, ['A'])
assert.equal(d.proof.meta.branches.length, 2)
assert.deepEqual(G.readGeometry(d.forms.svg), K.read(d.forms.text))
assert.equal(P.demo('independent').independent, true)
assert.equal(P.demo('limited').meta.status, 'limited')
const s = K.run(K.sample('proved'))
assert.equal(s.challenge.count, 16)
assert.deepEqual(s.challenge.open.necessary, ['Master'])
assert.deepEqual(A.demo('joint').independent, [['Shape','Meaning']])
assert.deepEqual(A.demo('audited').necessary, ['Witness'])
assert.deepEqual([R.demo('echo').n, R.demo('opposed').n], [2,0])
assert.equal(R.demo('excluded').local, null)
assert.equal(R.demo('excluded').forced, 1)
assert.equal(D.demo('total').counter.onHalt, 'loop')
assert.equal(D.demo('partial').status, 'unresolved')
const lang = K.revise(s, {language:{kind:'checks'}})
assert.equal(lang.language.expressible, false)
const richer = K.advance(lang, {op:'extend',value:['OriginalQuery']})
assert.equal(richer.language.expressible, true)
assert.equal(S.demo('weighted').probability.fraction, '1/4')
const record = K.replay(fs.readFileSync('limits/review-chain.limits.json','utf8'))
assert.equal(record.history.length, 6)
assert.equal(record.reflection.level, 3)
assert.equal(record.reflection.forced, null)
console.log('Self-validation examples reproduced.')
```

## 1. Three distinct readings of a statement

The symbolic form of the opening problem is below.

```text
atoms A B
world A B
facts none
R1 A -> B
R2 !A -> B
ask B
```

The world is a proposed interpretation for inspection. It stays outside the proof's initial facts. The query and its negation can each be tested. In the geometric form a circle affirms a token and a square negates it. The tick position on a token distinguishes the eight possible names A through H. Row and column positions distinguish world, supplied facts, joint antecedents, rule conclusion and query. Rule identities follow row order. A blank facts row starts no derivation.

### Base proof procedure

Treat a literal and its negation as separate signed tokens. Begin with every declared fact. If every premise of a rule has been obtained, add its conclusion. Continue until no new literal appears. At most twice the atom count can be added. This final set is the **closure**. The audit includes the ordered derivation, proof of the requested literal or its opposite when available, and the remaining blocked rules with their missing premises.

A derivation certifies that an entry can be obtained. A closed set containing the facts and omitting a literal certifies that it cannot be obtained. To see why, proceed by induction on the length of any purported proof. Every fact belongs to the closed set. Every rule applied to members of the set also concludes a member. A token outside the set can never be the last step. This argument depends on the list of permitted inferences being complete.

Proof19 also searches backwards from each signed goal. The depth bound of twice the number of atoms suffices here. On a shortest proof branch a repeated literal would allow the later subproof to replace the earlier instance, shortening the branch. The two algorithms share an input format, engine and runtime. Agreement cannot exclude a common error.

### Binary interpretation

A separate evaluator enumerates every binary assignment. It treats the two signs of an atom as complements. A rule holds if its conclusion holds or some premise fails. A compatible assignment satisfies every fact and every rule. The query is evaluated in the indicated world only if that world is compatible. An impossible interpretation is flagged. If there are no compatible worlds, semantic judgement is withheld. Any syntactic forward steps remain visible for diagnosis.

| Example | Indicated truth | Compatible worlds, in atom order | Reason for the result |
|---|---|---|---|
| cases | B is true | 01, 11 | No initial fact. Both models satisfy B. |
| independent | B is true | 00, 01, 11 | Two models disagree, so the theory leaves B open. |
| proved | B is true | 11 | Fact A triggers R1. |
| denied | B is false | 10 | Fact A triggers the rule for !B. |
| cycle | B is true | 00, 11 | Agreement of A and B allows both values. Neither rule can start. |
| limited | !A is true | 00 | !B and the conditional from A to B rule out A. The forward procedure lacks contraposition. |
| conflict | No valid reading | None | The supplied facts and rules have no binary model. |
| invalid | Indicated world rejected | 01, 11 | The rules have models but the indicated world 10 is outside them. |

The engine enumerates **all** forced signed literals and subtracts the closure to discover gaps beyond the query. When a goal or its opposite is forced but absent from the closure, it searches for a minimal number of other unresolved atoms to split on. Each complete assignment to these split atoms must yield a forward derivation of the same goal. A contradictory branch cannot win by default. The procedure records the assumed premises, proof steps and compatible model count for each successful branch. A direct proof needs no split.

In the opening case the split on A gives B on both branches. The extension adds a rule of reasoning by exhaustive binary cases. In **deep** it needs both A and C, giving four branch proofs. In **limited** the case procedure cannot close the gap. This is a limit of the declared extension. In **independent**, no model-preserving sound rule can establish B as an unconditional consequence of those premises. An additional factual restriction would be needed.

This calculus is finite and its derivability problem is decidable. A missing proof here does not demonstrate arithmetic incompleteness or universal unprovability.

### Form limits and interchange

A theory has atoms, actual, facts, rules and query. Use one to eight distinct atoms A through H, a string of one bit per atom in the declared order, up to sixteen unique signed facts, and up to 32 rules with consecutive IDs R1 to R32. Each rule has id, if (one to eight distinct signed literals required together) and then (one signed literal). A query is one signed literal. Use a leading ! for negation and spaces around & and the rule arrow. The declaration has four fixed lines plus one line per rule. See the .theory.txt examples.

Read a sign accepts canonical text or SVG. Sign19.readGeometry removes printed text and recovers the system from token shape, position and tick offsets. It regenerates the canonical geometry and compares it with the input. Sign19.readSVG also checks the printed labels. The reader handles this exact grammar. Redrawn or arbitrarily transformed artwork may fail. The sign preserves a theory and the indicated state. An audit preserves what was concluded and the surrounding experiments. The sign cannot certify that the theory is the one an author intended.

## 2. Challenging the machinery itself

For each theory, Challenge19 constructs every possible set of signed conclusions. With n atoms this gives 2 raised to the power 2n, at most 65,536 sets. A proposed set C has three checks.

- **Support** checks that every member is provable, using a backwards derivation table. It prevents unsupported additions.
- **Coverage** requires all supplied facts in C and closure under every declared rule. It prevents omission of required consequences.
- **Source** compares the candidate problem with its retained reference by regenerating the declaration and sign.

For a fixed source, Support puts C inside the least closure. Coverage puts the least closure inside C. The engine checks their conjunction against the reported closure on every candidate. Results with the same pass bits are grouped, with counts and an explicit representative. In the direct proof with A as fact and one rule from A to B, three sets omit a requirement while passing Support, three contain unsupported entries while passing Coverage, nine fail both checks and exactly one passes both. Mixed means both tests failed. A bad addition can itself trigger a missing consequence.

The next two trials flip the question from B to !B while leaving the theory fixed. The calculated closure is unchanged because the question does not enter forward chaining. A changed submission and intact reference produce bits 110. Change both and the result becomes 111, identical to the original. The experiment knows which task was intended because its outer record retained the starting task. The inner validators lack that view.

**Interpretation.** The test targets the proposed closure for the correct question. It does not change a saved file outside the experiment. Trusting Master excludes the BothCopies control. It does not prove that the original was stored correctly. Replacing an entire audit together with its evidence can yield a different, internally consistent investigation. Keep the original independently.

### Auditing validators

Each validator has an id and uses, a list of dependencies. A dependency may name another validator or an external source. Each diagnostic world has an id, valid flag, one pass bit per validator and explicit fault labels. Select a panel and a list of trusted sources. All selected validators must pass for the panel to accept a row.

Pari enumerates all nonempty subsets of validators. A panel is adequate on the retained table if it accepts every valid control, rejects every retained faulty control and at least one faulty control remains. The shortest adequate panels are reported. A separate result restricts this search to panels with at least two validators, no common dependency and no reachable cycle. This is structural disjointness in declared provenance. It cannot show statistical independence or exclude a hidden common cause.

Trust in a named source excludes faulty rows carrying that label. A row with no labels cannot be waived. No valid row may carry a fault label. Pari searches for all inclusion-minimal additional trust sets that remove every missed fault while retaining a negative control. The intersection of successful repairs identifies assumptions common to those repairs. If there is no repair, the empty intersection is not a recommendation. Fault labels missing from all declared uses are prompts to investigate the dependency model. They do not by themselves establish causation.

| Control set | What Pari discovers |
|---|---|
| Complementary checks | Each single validator misses an error. The pair separates the three control rows. |
| A shared reference | KeyFault defeats both. The corresponding repair assumes Key remains healthy. |
| Audit the reference | The third validator catches KeyFault. WitnessFault still passes, shifting the required assumption to Witness. |
| A circular audit | All tabulated controls are classified correctly, yet Shape depends on Key, which depends on Shape. |
| An undeclared dependency | RelayFault passes and its label Relay is absent from the declared dependencies. |
| A valid case rejected | Excluding faulty rows cannot fix a false rejection. |

The editable input comprises validators, worlds, selected and trust. Use one to six validators with up to four dependencies each, one to 64 control rows including both classes and no more than ten distinct source or fault names. IDs start with a letter and allow up to 31 more letters, digits, underscores or hyphens. See the audit component of **limits/audit-audited.input.json**. Example control tables are synthetic. The Check the checker transfer computes a new table from the current problem.

## 3. Reflection and higher levels of judgement

Each named node is an equation. A source supplies 0, 1 or null for an open value. IS repeats another verdict, NOT reverses it, AND needs both inputs and OR needs either input. Labels identify the objects under review. This is a deliberately small metalanguage for discussing verdicts.

**Local evaluation.** Start with all values unknown. Supply sources, then repeatedly propagate decisive results in parallel rounds. An unknown sign stays unknown under negation. A false conjunct settles AND, and a true disjunct settles OR, even if the other input is open. The remaining inputs must be known for a binary result. The process terminates because a node can move from unknown to a known value only once. The table shows the round at which that happens.

**Global evaluation.** Independently try every total binary assignment to the nodes. Keep exactly those satisfying all equations, including any equations outside the dependency graph of the goal. A local result must agree with every compatible binary solution whenever at least one exists. An open local value can still be forced by the global constraints. The number of solutions is a count, without a prior probability.

| Network | Local result | Simultaneous binary analysis |
|---|---|---|
| V repeats V | Open | Both 0 and 1 fit. The loop supplies no reason to choose. |
| V negates V | Open | Neither assignment fits. The equations are inconsistent under this interpretation. |
| V repeats V, N negates V, E is V OR N | E open | Both binary solutions make E true. The binary analysis uses the dependence between V and N. |
| V is Check OR V with Check supplied as 1 | True | The independent input anchors a conclusion in a cyclic graph. |
| A disconnected contradictory equation | A local observation can still settle its own goal | The global system has no solution. A local value cannot certify the entire theory. |

When opposite verdicts survive, the observer checks whether they can have identical values at every source reachable from the goal. If yes it supplies a pair witnessing internal ambiguity. Otherwise it shows which competing assignments differ on at least one reachable source.

For a forced answer or an inconsistency, the engine starts with all equations and greedily drops equations whose removal preserves the result. It reports one inclusion-minimal subset. Each retained equation has a witness showing what is possible without it while the other equations in the subset remain. Other minimal subsets may exist. The depth and paths are local to the goal. The simultaneous analysis constrains the entire network.

### What changes when a reviewer is added?

Add a reviewer creates an open source PeerN and a judgement ReviewN that is the conjunction of the previous verdict and PeerN. The new goal is ReviewN. Choose Supply 0 or Supply 1 to investigate a possible input. If the prior verdict is already false, the conjunction can be settled even before the extra input arrives. A true prior verdict requires the added premise. Therefore the experiment can distinguish a new structural dependency from one strictly necessary to decide this case.

This is one possible standard of review. It does not show that every stronger validation method generates infinite regress. Acyclic sources have level zero and a compound judgement stands one level above its deepest dependency. A reachable cycle prevents this strict ordering. The network editor takes goal and nodes. Each node specifies id and op. For source include value. For is or not provide args with one name, and for and or or provide two. Use up to twelve nodes, permitting at most 4,096 binary assignments. An added reviewer needs two free slots.

## 4. Independence, inconsistency and undecidability

A single proposition can be independent of a specified theory. Two compatible interpretations with opposite answers establish this for the binary consequence relation. A different situation arises when no interpretation fits the theory. Neither observation proves that there is no algorithm deciding some whole class of questions.

The Decidability view implements a conditional argument about an unrestricted termination checker. The object language is assumed capable of representing programs as data, invoking a proposed checker H on a program and an input, branching on its answer and deliberately looping. Suppose H always returns a correct binary answer on the entire class, including the constructed program on its own description.

Pari constructs the possible two-branch responses of a program D. The program on input x consults H(x,x). Each of two possible predictions can be followed by halt or loop. Of the four resulting policies, one instructs D to loop on a halt prediction and halt on a loop prediction. Substitute the description of D for x. A halt prediction makes the program loop. A loop prediction makes it halt. This exhausts the permitted answers. The conjunction of the stated conditions is impossible.

The certificate is a finite analysis of the answers a hypothetical universal checker would have to supply. It does not simulate an unbounded computation or detect divergence by waiting. The engine performs this specific construction using a supplied family of policies. It has no general method to classify a new mathematical problem as undecidable.

The three contract flags are self, total and loop. Permitting a refusal adds a compatible answer that makes no prediction. The sample program halts on refusal. A typed hierarchy keeps the constructed self-application outside the checker's domain. Removing the loop instruction prevents the opposing behaviour. Removing any one commitment disables this argument. In all of these cases Pari reports unresolved. No existence proof follows merely from avoiding this particular contradiction.

## 5. The expressive boundary of an entire grammar

Let a finite interpretation assign bits to the declared predicates in each world. An external observer also supplies a target bit per world. The internal language can use only the allowed predicates, Boolean constants, negation, conjunction and disjunction. The observer can ask whether that target is definable without giving its value to the internal language.

1. Group worlds by their visible bit strings. Each atomic formula has the same truth value on equal strings. Negation preserves equality, and so do the two binary connectives. By structural induction every formula, regardless of length, has the same value on equal strings.
2. A pair with equal visible strings and opposite target values is therefore a proof of inexpressibility in this language over the given worlds. A search timeout would not be such a proof.
3. Conversely, when every group has a single target value, write a conjunction describing each positive string and join them with OR. Constants cover the empty vocabulary and constant targets. This expression reproduces the target on every listed world.
4. Enumerate the inclusion-minimal sets of visible predicates sufficient for a definition, or the inclusion-minimal additions of dormant predicates that would permit one. Minimality refers to the predicate set. The displayed formula need not be the shortest expression. If even all supplied predicates fail, the result calls for a new distinction outside the supplied vocabulary.

A finite table can thus certify a statement about arbitrarily long expressions in this specific grammar. It cannot establish that a concept is beyond all conceivable languages. The test depends on the world list, predicate semantics, available connectives and the external specification of the target.

### Three live transfers

- **Hide the queried atom** takes the compatible binary models of the current proof. The target is the truth of its signed query. The other atom names remain available. In An unsupported cycle, A and B agree in 00 and 11. B is definable by A while its actual value is still open from the premises alone.
- **Use validation results** transfers the challenge control groups. The target asks whether the submission has the original question and the correct closure. The visible predicates are Support, Coverage and Source. Original and BothCopies give identical visible bits. Add OriginalQuery, representing access to a separate retained question. With A direct proof the definition simplifies to Support AND Coverage AND OriginalQuery on these examples. The extra predicate is explicitly supplied as an independent comparison. It cannot be recovered from the three original bits.
- **Use Foundations** uses the current 0.18 boundary, including its measurement history. An imported .foundations.json audit is verified first. The experiment uses the surviving worlds and permitted readings. Nonstandard predicate names are replaced by Test1, Test2 and so on in the original order if any name is incompatible. Earlier probability weights are not inferred from world counts.

In the hidden-key example, Light and Key are two binary variables. Signal is their exclusive OR. Light alone leaves indistinguishable opposite cases. Access to Key or to Signal would suffice. Choose Signal for an indirect definition. Pari constructs `(!Light & Signal) | (Light & !Signal)`.

### Different kinds of missing knowledge

| Finding | Operational meaning in this version |
|---|---|
| Ignorance | Both target values remain possible, with no probability model supplied. |
| Quantified uncertainty | Both values remain possible and externally supplied positive weights allow a probability. |
| Proof gap | A finite closure omits a literal forced by the binary interpretations. |
| Independence | Compatible interpretations disagree. The stated theory does not force either answer. |
| Inconsistency | No compatible binary interpretation exists. |
| Undecidability of a class | The self-application construction defeats any purported total correct checker satisfying all stated premises. |
| Inexpressibility | A pair of worlds makes the target undefinable by every expression in the permitted grammar. |

These findings can overlap. In Known weights the weights 3, 1, 3, 1 give affirmative mass 2 out of 8, or 1/4. Light alone still fails to express the target. Assigning a probability does not automatically create a predicate for a missing distinction.

Language data contains question, operators, worlds, allowed and weights. Use up to eight predicate names, up to 256 worlds and distinct identifiers. A world has id, target and a string bits in operator order. A predicate name starts with a letter and uses up to 31 further letters, digits or underscores. Allowed is a subset of operators. Weights is null or a list of positive integers up to one million, one per world. The exact fraction uses their sums. Empty tables receive a conflict verdict. If all compatible worlds agree, the answer is settled irrespective of the probabilities.

## 6. Replaying and challenging the result

Each of the 35 examples in **limits** includes a .limits.json audit, .input.json source and matching .theory.svg and .theory.txt representations. **decisions.csv** indexes their results. The validator, reflection, contract and vocabulary columns refer to the current inputs of those separate experiments. The proof status concerns the signed theory. Standalone examples intentionally preserve other starting examples for comparison.

**Starting a run.** Limit19.run accepts proof, audit, reflection, language, contract and steps. The first three match the inputs of Proof19, Audit19 and Reflect19. A contract has the three flags described above. A language is either kind table with value equal to a Scope19 input, kind earlier with value equal to a Boundary18 input, or kind proof or checks. The latter two use the current proof and require no supplied table. The editors inside the workbench accept their own component JSON. In the language editor use the displayed table itself. Open audit expects a complete .limits.json or .foundations.json document.

**Changes.** Limit19.advance replays an audit, appends an action and rebuilds its consequences. Use at most 24 steps. Each has an op. The operations select and trust take a value containing the full chosen array. Challenge replaces the validators with the computed checks. Extend takes one proposed addition as value. Lift adds a reviewer. Resolve takes the open id and a value of 0 or 1. See **limits/review-chain.input.json** for a six-step example. Restoring the starting point removes these actions. Editing a base input via Limit19.revise starts another inquiry, retaining snapshots of the other editors. Save audits before such changes. Workbench Undo and Redo retain up to twelve states in memory.

**Replay guarantees.** Limit19.replay recomputes and compares the complete serialised record. This is a strict structural comparison, so arbitrary reordering can fail. Altering a conclusion alone fails replay. A consistent re-creation of the entire record from different starting data can succeed. The engine relies on its code, runtime, logic and preserved input. Several test implementations deliberately use different algorithms. They still run in the same software environment. An independent person or system can recheck the finite tables, witnesses, sign and derivations from the supplied files.

**Volunteer study.** Read **study/exercise19.md** before distributing **study/Limit-study.html**. The 12 scored items per reader separate truth in the displayed interpretation from derivability of either sign. The three forms are symbolic text, a labelled sign and both together. The test harness exercises 36 schedules and 432 scripted trials. **study/Limit-responses.csv** is blank apart from its header. Human comprehension, usability in a live browser and effectiveness outside the constructed cases remain unmeasured.

**Software evidence.** See **audit/software-checks-0.19.txt** for the complete transcript. The checks include exhaustive small truth functions, independent proof and closure algorithms, counterassignments to essential equations, failures shared between validators, sign recovery without label text, invalid inputs, all example audits, and simulated workbench and volunteer controls. The ability to repeat an argument is one condition for scrutiny. It cannot justify every assumption used in that argument.
