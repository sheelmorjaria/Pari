# Pari 0.9 | Validation reference

Open Pari-0.22.html locally. Choose **Validate**. Try **Gate rule**, **Reverse Passage**, then **Check round trip**. A signed counterexample can be perfectly reproducible. A fresh rendering of the wrong rule still encodes that rule. The separate requirement is what makes the mistake detectable.

## What the verdict means

The upper part of a document generates cases and calculates beliefs or probabilities. The lower part asks what those cases establish. Checks never eliminate a case, set a variable, change a ranking, send a message or train a learner. A failed requirement stays inspectable and is a valid document. A syntax error or disagreement between internal calculations rejects the draft, leaving the previous results in view.

| Signal | Interpretation |
|---|---|
| Pass | Every agent has at least one applicable check. All checks pass and all queried probabilities are defined. |
| Fail | One or more requirements fail. Look for a counterexample, an absent witness or the actual quantity. |
| Unknown | A necessary population is empty, a query has zero conditioning mass or a checked mean is undefined. |
| Untested | At least one agent has no applicable checks and no higher-priority issue applies. |
| Round trip succeeds | Visible instructions recover the saved model, the drawing regenerates, and the saved answers reproduce. |

Priority is fail, unknown, untested, pass. All individual outcomes remain available. An undefined question affects the verdict even when a different question was the only one tested. The machine agreement indicator concerns the internal calculations. A claim may still fail. No check establishes the truth of an observation, the appropriateness of a causal model, the author's intention or the correctness of the verifier itself.

## A complete model

```text
lab Harbour
agent Noor
agent Ivo
prior Noor Rate 1 1
prior Ivo Rate 2 2
sample Dock Noor Rate 8 2
send Noor Ivo Dock
uniform Tide 0 10 m
threshold High Tide ge 6
coin Ready $Rate
cause Open High | Ready
cause Leave Open & Ready
ask Departure Leave
ask Gate Open
ask GivenOpen Leave given Open
decide Sail Departure ge 2/3

validate HarbourRules all
invariant Safety Leave -> Open
possible Waiting Open & !Leave
equivalent Link Leave == (Open & Ready)
for Noor expect Baseline Departure eq 3/4
mean Level Tide eq 5
justify Trace Departure
```

This version adds two baseline checks to the built-in Harbour. Choose Observe to challenge them. A check that fails after a change may identify an outdated expectation. Ask whether the model or the expectation needs revision. Undo restores the previous source. Restore accepted discards an unapplied draft. Saving persists the accepted source and evidence. History is session-local.

## Syntax and scope

One declaration per line. A hash starts a comment. Parsing normalizes whitespace and removes comments. Names in the lab and checks use 1–28 ASCII letters, digits and underscores, beginning with a letter. Names are case-sensitive. Avoid using the separator word given as a variable name. The comparisons are lt, le, eq, ne, ge, gt. Exact integers, finite decimals and fractions with positive denominator are accepted for measurements. Give a bare fraction such as 2/3 for a probability.

Boolean formulas use ! for negation, & for conjunction, | for disjunction and -> for material implication. That is their precedence, highest first. Implication groups to the right. Add parentheses to make grouping explicit. A Boolean formula can use only Boolean events. A threshold converts a continuous input to an event.

| Declaration | Interpretation |
|---|---|
| lab N | Begin a named lab. |
| agent A | Declare an independently evaluated perspective. |
| prior A P a b | Positive integer prior counts for the rate P. Declare one prior for each agent and each learned rate. |
| sample ID A P s f | Record a distinct batch owned by A, with s successes and f failures. |
| send A B ID | Offer the original batch from A to B. A may be a relay. |
| trust B A | B accepts records from its immediate sender A. Receiver comes first. |
| withdraw ID | Remove a batch from every active ledger. Delete this line to reinstate it. |
| uniform X L U unit | Independent continuous source on the closed interval [L,U], with L less than U. Units label the axis. |
| coin E p | Independent Boolean draw with probability p. A learned rate is written $P. |
| threshold E X op t | Set E by comparing X with the constant t. |
| cause E F | Set E equal to the Boolean expression F as a structural equation. |
| observe ID F | Retain only cases in which F holds. All current observations apply together. |
| do E 1 | Replace a Boolean mechanism with true. 0 sets false. |
| do X t | Pin a continuous input to a value inside its declared interval. |
| ask Q F | Compute the probability of F after the active observations and interventions. |
| ask Q F given G | Restrict the question to G before normalizing. |
| decide D Q op p | Compare the result for Q with p. The possible results are yes, no and unknown. A decision has no automatic effect. |
| for A LINE | Restrict a mechanism, observation, intervention or decision to A. The same prefix also works on a check. |

Shared clauses apply to all agents. Local clauses are added to the shared clauses. They cannot silently override a duplicate declaration. To specify two different equations for Access, give one local equation per agent and omit the shared equation. Question names and formulas are shared. Every agent must be able to interpret every question. Each agent's graph is validated as acyclic even when intervening. Removing an intervention must leave a valid model.

## Authoring a useful test

Write **validate NAME** with optional **all** or **retained**, followed by 1–48 uniquely named checks. All is the default. Logical checks under all consider every structurally admissible case after interventions and before observations, including zero-mass cases. Retained applies the observation filter as well. Quantities always use the updated measure. If no cases exist in the selected population, logical checks return unknown.

| Check | Meaning |
|---|---|
| invariant ID F | Every selected case satisfies F. Return the first falsifying case on failure. |
| possible ID F | At least one selected case satisfies F. Return the first witness on success. |
| equivalent ID F == G | Both formulas have the same truth value in every case. Return the first disagreement. |
| expect ID Q op p | Compare query Q with p exactly. |
| mean ID X op t | Compare the updated mean of X with t exactly. |
| justify ID Q | Reproduce the probability from matching and eligible mass and report the case counts. |

Use the prefix **for Noor** to restrict a check. The same ID cannot be reused for another agent. Invariant implication can be true whenever its antecedent never holds. Add a separate possible check on the antecedent if that matters. Equality of probabilities is weaker than logical equivalence. An equivalence holds only in the selected population. Including a rule as an assumption can make a check of the identical rule trivially pass. To test direction, preserve the check and change the rule. To test necessity, remove the suspected assumption and look for a counterexample.

**Use current Ensemble** takes a snapshot of the accepted 0.8 document. It adds a justify check for each existing question. Add domain requirements to test intended meaning. The existing world tree, frame restrictions, event evidence, ranked reports, likelihoods and priors remain under Ensemble semantics. Checks apply to the selected belief frame's varying events. They do not quantify over arbitrary nested frames. The other source tabs remain independent. The lab and the Ensemble are two model types with a common validation layer. Lab declarations cannot be pasted into a Worlds scope. For Board, Context and Worlds operations consult their earlier references.

## Exact continuous cases

Each independent uniform source is split at every internal threshold and at both endpoints. A point occupies its own cell of probability zero. An open interval (a,b) has mass (b−a)/(U−L) and conditional mean (a+b)/2. Every permitted threshold is constant on each cell. Consequently, checking one representative per interval is exact in this grammar. A pinned continuous input has one point cell of mass one. Boolean sources retain both truth values even at probabilities zero and one unless pinned.

Cartesian products of the source cells give the cases. Their masses multiply. Evaluate each equation in dependency order. An observation retains matching cases, and a question divides the mass of its matching cases by its eligible mass. A zero denominator produces an undefined answer. For example, in zero.pari.txt the exact reading Height = 6 has a logical witness and zero prior mass. Instead, **do Height 6** explicitly sets that value and defines a new distribution.

No general densities, arbitrary functions, unit conversion, continuous correlations or numerical sampling are implemented. To model dependent events, use shared causes or the joint table in Ensemble. Pins perform interventions on declared mechanisms. Observational data alone cannot identify those mechanisms here. Paired counterfactual histories with shared latent noise are outside this grammar.

## Learning and exchanges

For a prior Beta(a,b) and distinct accepted batches with totals s,f, the new parameters are a+s and b+f. The probability of success on the next trial is (a+s)/(a+b+s+f). A new sample line accumulates experience. Editing trust, routes or withdrawals recomputes the entire ledger from source. The current ledger is saved with the text. Observations condition a run. Only a sample changes the learner's counts.

Use distinct trials from an exchangeable binary process. Reusing the same learned mean in two coin declarations creates conditionally independent draws at that fixed mean. The engine does not integrate over shared uncertainty in a latent rate. It cannot detect overlapping real-world records assigned different IDs. It cannot infer reliability, discover equations or authenticate a sender.

Communication is a local simulation. A directed offer contributes only when the sender possesses the record and the recipient trusts the immediate sender. The initial owner always has an active record. Traversal chooses a shortest route with send order breaking ties. A recipient counts an ID once, including in cycles. A held route lacks trust. A blocked route lacks a sender copy. A duplicate reaches a recipient who already has it. Withdrawals remove contributions throughout the network. Agents communicate batches, retain their own priors and may have different observations, causal equations, interventions and decisions. No network traffic, background agents, negotiation or exchange of arbitrary conclusions is involved.

In **Local plans** both agents agree on Working = 3/4 and Staff = 1/2. Ada uses a conjunction and Bo a disjunction. The predictions are 3/8 and 7/8. Add **for Ada observe Roster Staff**. Ada moves to 3/4 while Bo remains at 7/8. The original baseline test for Ada now fails.

## The two readings and the audit trail

The normalized text and the structured diagram encode a common versioned packet. The on-screen chart summarizes one agent. Its continuous line shows case boundaries and interval masses before filtering. The short threshold lines show included values in green. A filled dot includes the point and a hollow dot excludes it. A solid mechanism arrow connects inputs to an output. A double slash marks a cut input or a nondelivering route. A message carries the original record ID. Horizontal blue bars represent updated probabilities. Exact values and any shortened labels can be inspected in the tables and the full source. Very close points may occupy the same pixel.

The saved SVG adds a complete visible instruction strip. Diagram mode supplies numeric operator codes with glyphs and a key. Fused mode uses the textual operators. A separately embedded packet records all agents, checks and view selection. On import Pari reads the visible instructions, rebuilds the model, compares it to the packet and regenerates the complete SVG. Any mismatch rejects the sheet. The grammar is structured SVG, with exact matching apart from outer whitespace. Arbitrary drawings and images of the overview cannot be imported. Editing the source and regenerating a sheet is the supported editing path.

The evaluator and verifier compute the partition, graph, observation filters, exact masses and means using separate paths. A second expression evaluator checks logical tests. Forward delivery is checked against reverse reachability. For imported Ensembles, the second path checks legal worlds, evidence filters, ranks, best assignments and query results. Both paths share some infrastructure and the author's source. A common mistake can survive. They are software cross-checks, with no claim of a universal proof of soundness.

A saved JSON report contains the normalized source, checks, first witnesses, quantities, decisions, record ledgers and delivery outcomes. Replay requires exact regenerated field order and content after JSON parsing. It does not authenticate a file or its origin. If a report reproduces, inspect its status separately. An intentionally failed report can replay successfully.

## Practical limits

- Up to 16 agents, 16 learned rates, 128 batches, 256 offers and 1,000,000 in any input count. A batch must contain at least one trial.
- Per agent, up to 32 variables, 16 observations, 16 queries, 16 decisions and 4,096 cells. Across agents at most 32,768 cells. Formula limit 96 tokens.
- Text limit 190,000 characters and 2,300 nonempty instructions. Most lab lines accept 1,024 characters. The agent section has up to 1,024 lines of at most 512 characters. Graphical and report imports accept files up to 12 MB. A large SVG may exceed viewer limits. Keep the text as a portable copy.
- A lab measure accepts up to 31 decimal digits or up to 32 digits on each side of a fraction. Measurement labels carry no dimensional analysis. Use the same unit consistently on an axis.
- In imported Ensembles the 0.8 bounds still apply, including ten varied events. See ENSEMBLE.md.

## Offline API

Run this example from the extracted kit with a recent Node.js. No third-party dependencies are required.

```js
const {Verify: V, ProofSheet: S} = require('./engine/pari.js')
const d = V.parse(V.edge)
const check = d.runs[0].checks.find(c => c.status === 'fail')
console.log(d.status, check.witness.ranges, check.witness.mass)
const svg = S.sheet(d.packet, 'icons', 'Noor')
const reread = S.read(svg).d
console.log(V.replay(V.report(reread)), reread.ok)
const harbour = V.parse(V.sample)
for (const value of ['base', 'see', 'do']) {
  const edited = V.edit(harbour, {kind:'setting', value})
  console.log(value, edited.runs.map(r => [r.agent, r.queries[0].p]))
}
```

The first case reports fail, Height {6}, mass 0. The two booleans are true for replay and false for the claim. Run **node engine/test.js** for the complete suite including the older components and simulated interface controls. The audit log records software behaviour. A human study and live browser layout checks remain separate.
