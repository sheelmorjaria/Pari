# Pari 0.8 • Ensemble reference

## What has changed

A Worlds tree supplies a typed dictionary, the surrounding record and the perspective of an agent. An ensemble adds a finite set of binary event choices, constraints, a prior weighting, named evidence and questions. All views are computed from a single operator packet. Complete files in the ensembles folder open directly in the Ensemble tab. The original Worlds editor and its open-ended, four-valued evidence remain available.

A reconstruction of the harbour example begins with the complete tree in Harbour-start.ensemble.txt. Read the final section below that tree.

```text
ensemble Crossing in Tower
vary Open Leave
mass 00 2
mass 01 0
mass 10 3
mass 11 5
require Passage Leave -> Open
query Departure Leave
query ThroughGate Leave given Open
query Waiting Open & !Leave
```

Each candidate is a complete assignment to the selected events within **one active belief frame**. The harbour record reports Open and denies Leave. Tower represents Ivo’s own belief and initially supports Leave. Only explicit imports carry signs from the record into that perspective. An ensemble built in Echo would describe Noor’s belief as attributed by Ivo. Sharing the same agent name across frames never combines their evidence automatically.

## Generation

For n choices enumerate the 2^n distinct bit strings in lexical order. Bit i states whether event i in the vary line occurs. Every selected event is true or false in an assignment. Events outside this projection retain their original meanings in Worlds. Missing information there does not assert falsehood here. When information is missing both alternatives can remain.

The solver forms three sets.

1. **Admissible worlds** satisfy all require expressions, the selected frame’s event rules touching the chosen events and the signs of its explicit event imports. Both ends of each relevant rule must be in vary. An unresolved import imposes no restriction. A disputed import imposes both restrictions and leaves no classical completion.
2. **Retained worlds** are admissible worlds that satisfy every current observe expression. Queries test possibility and necessity over this population, restricted by any given condition. A retained world of zero weight still counts. The empty population has neither modal answer.
3. **Best worlds** are all retained worlds attaining the best evidence ranking. Their consensus supplies the revised event beliefs. A rank tie can resolve some events while leaving others open.

The selected event rules are checked as material implications against complete assignments. A rule A implies B excludes A together with denial of B. As a result, an observation denying B can force denial of A in all remaining assignments. This consequence concerns the generated population. The original forward rules in Worlds continue to use explicit premises. Relationship rules, timestamps, intention marks, probability annotations, confidence ratings and neighbouring contexts do not silently become filters or likelihoods.

## Evidence, priority and revision

| Instruction | Effect |
|---|---|
| `require Passage Leave -> Open` | Fixed constraint on the prior population |
| `observe Gate Open` | Trusted observation. Removes incompatible worlds after the prior is calculated |
| `report Manifest 2 !Leave` | Defeasible report at priority 2. Reorders worlds |
| `sense Ping Leave 3/4 1/4` | Observed sensor result. The two numbers are likelihoods given Leave and given its denial |
| `query Waiting Open & !Leave` | Test a conjunction |
| `query ThroughGate Leave given Open` | Restrict this question to cases with an open gate |

The belief operator is a **priority-based revision policy**. Each candidate receives ten violation counts ordered from priority 9 down to 0. Every distinct report ID counts once at its priority. Identical signed direct claims from the original belief count once at priority 0. An opposing pair there can be tied. Compare candidates lexicographically. First minimize violations at priority 9, then 8, and so on down to 0. Lower levels never overturn a decision already made at a higher level. No tie is broken by row order or numerical weight.

An event becomes supported when true in every best world, denied when false in every best world and unsettled when the best worlds disagree. A disjunction can be certain even if both single events are unsettled. If no candidates survive, return an empty result and suspend projection. Resolve the inconsistent requirements or withdraw an observation.

Each addition, replacement or withdrawal recomputes the complete ranking from the stored source. The same active evidence gives the same semantic answers in any arrival order. An ID identifies an evidence item. Reusing its ID replaces it. A new ID is a new vote or factor and can change the answer. Use the same ID to correct a reading. Avoid duplicate reports from one source. This is a transparent revision policy, not a claim about human judgement.

## Probability

Choose exactly one starting distribution.

- `uniform` gives each assignment one unit of weight.
- `independent Event P` gives a prior probability for each named event. Supply one row per choice. A world’s weight is the product of each event probability or its complement according to its bit. Conditioning on constraints can introduce dependence.
- `mass Bits W` gives nonnegative relative weights for any joint distribution, including dependencies. Supply all assignments, including exclusions and zeros. At least one input weight must be positive.

Normalize raw weights over admissible worlds for the blue prior bars. For the green updated bars, retain only worlds consistent with observations, multiply each initial weight by all applicable likelihoods, then divide by their total. Each sensor supplies the probability of receiving the observed result given the truth or falsity of its formula. Multiplication assumes the readings are conditionally independent **given each complete world**. If sources overlap, supply a justified joint likelihood or a joint distribution instead. These parameters are author inputs. A probability of 1 from the weights still allows a logical counterexample of weight 0.

For a query Q given C, sum the resulting weights where Q and C hold, and divide by the total weight where C holds. Apply this separately to the prior and the update. A zero denominator yields an undefined probability. It never falls back to equal weights. The ranked conditional answer uses the existing best worlds satisfying C. It does not rerank the entire population under a new observation. To do the latter, add an observe line.

All numerical operations use integers and reduced fractions. The chart shortens long results for readability. Inspect individual rows, the question table or the CSV for exact values. The bars depict unconditional world weights even when the selected question is conditional.

## Language and limits

Use a valid 0.7 Worlds document followed by exactly one ensemble line and one vary line. The tree needs allow occurs and an active belief frame. To open a generated candidate also declare allow possible and leave room for another frame. Newlines delimit instructions. Comments begin with #. Names are case sensitive. The word given is reserved among varied events.

Boolean expressions permit event names, parentheses, unary !, binary &, binary | and implication -> in descending precedence. Implication associates to the right. The same language works in filters, reports, sensors, questions and their conditions. Each formula has at most 96 tokens. The engine permits 1–10 varied events, 1–16 named questions, up to 12 sensor lines and at most 64 named instructions overall. IDs are unique across named ensemble instructions. Use decimal literals of up to 32 characters or fractions with up to 32 digits per component. The joint table uses a common denominator with a limit of 768 digits. The source limit is 160,000 characters. The original Worlds limits apply independently.

This enumerator is finite and propositional. It covers complete assignments of selected event occurrences. It does not enumerate new individuals, arbitrary binary relation tables, continuous time lines or every conceivable nested belief model. Multiple ensembles can target different frames in separate files. There is no fitted likelihood model, automatic source calibration or claim of real-world feasibility.

## Geometry and snapshots

Follow solid positive and dashed negative branches from the root. Larger projections switch to one row of signs per assignment. A double stop bar identifies a blocked assignment. In retained rows the filter sign says whether the question matches. Filled purple diamonds identify the entire best set. The bars use one common probability scale. At most sixteen assignments appear per page. The semantic counts and probabilities always include all rows.

**Open candidate in Worlds** adds one possible child to a copy of the original tree, carrying the chosen complete signs. **Open revised copy in Worlds** replaces direct event signs for the selected choices in that belief with their consensus. Its rules, imports and any dependent nested frames then recompute. Other direct signs and the enclosing record remain as written. A projection can fail if the Worlds frame or statement limits are full. The per-event consensus alone cannot preserve dependencies across alternatives. Keep the entire ensemble to recover the ranking, evidence and correlations. Neither copy overwrites the Ensemble source. Use Undo in Worlds to restore its previous tree.

**Use current Worlds** takes a snapshot from the accepted Worlds editor and starts a uniform analysis of its first active belief with all declared events, up to ten. To target a different belief, use the controls below the source or change the ensemble line. For larger dictionaries, paste the tree into Ensemble and choose the relevant subset in vary. **Generate uniform ensemble** replaces only the analysis attached to the accepted tree. Undo can restore the previous analysis.

Save text and Save diagram both store the complete model. The latter includes a checked SVG with the current page, source tree, query selection and the instructions needed to reconstruct every assignment. Pari reads the embedded operator data, recomputes and compares its entire drawing to the supplied SVG. A drawing editor may invalidate this check. The check establishes internal consistency only. A PNG or hand-drawn figure cannot be imported. CSV is a separate analysis export. It records every assignment with a case ID, event columns, exclusions, exact fractions, ranks and query matches. Excluded rows can match a formula without entering a query total.

## CommonJS example

From the extracted kit folder run a recent Node.js installation. No additional packages are needed.

```js
const {Ensemble: E, Fan, Scopes} = require('./engine/pari.js')
let d = E.parse(E.sample)
for (const line of ['report Manifest 2 !Leave', 'sense Ping Leave 3/4 1/4', 'observe Gate Open']) {
  d = E.change(d, {op:'put', line})
  console.log(d.best, d.queries[0].posterior)
}
console.log(Scopes.status(E.revise(d), 'Tower', 'Leave'))       // no
console.log(Scopes.status(E.preview(d,'11'), 'Case11','Leave')) // yes
console.log(Fan.read(Fan.sheet(d.packet)).text === d.text)      // true
d = E.change(d, {op:'drop', id:'Manifest'})
console.log(d.beliefs.Leave, d.queries[0].posterior)            // yes 5/6
```

The packet holds version, base tree, ensemble name, target frame, event indices, prior and typed formula trees. E.decode validates it and recreates the normalized text. d.all contains every assignment. d.rows contains the retained population. d.best contains the tied best bit strings. d.assessments explains which direct and reported claims prevail. d.queries contains modal answers, exact prior and updated values. A null probability means the relevant mass was zero. Read the warnings whenever no population or no mass remains.
