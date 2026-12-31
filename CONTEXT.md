# Pari 0.6 • Context and iconic grammar

A context is a local dictionary and reference frame followed by a sequence of identified statements. Each statement has a controlled reading and a geometric construction. Their common meaning lives in the structured document. The same shape can stand for different entities in two contexts, so the local key travels with the drawing.

## Try the distinguishing case

Open Pari-0.22.html and select Context. The original Harbour example permits departure under a rule requiring a causal link. Choose **Keep timing, remove cause**. The signal still precedes the gate opening. Permission loses its only proof. The conditional stays on the sheet, and there is no evidence denying permission either. Restore **Harbour example** and set S6 to zero. Permission still follows because the rule tests S2, independent of Noor's opinion of S2.

## Complete Harbour document

```text
context Harbour
roles Person Event Place Record
frame Noor Quay Log 2027-01-01T08:00Z 2027-01-01T09:00Z

type Person circle
type Event capsule
type Place hexagon
type Record box
object Noor Person
object Quay Place
object Log Record
object Signal Event
object Open Event
object Leave Event

allow time before Event Event
allow cause triggers Event Event
allow intent intends Person Event
allow link permits Event Event
allow probability
allow if
allow confidence
at Signal 2027-01-01T08:05Z
at Open 2027-01-01T08:07Z

say S1 Signal before Open
say S2 Signal triggers Open
chance S3 Leave 0.72 given Open
say S4 Noor intends Leave
if S5 Signal triggers Open -> Open permits Leave
confidence S6 Noor S2 4

```

## Define the scope

- Write one instruction per line. Blank lines and comments from `#` onward are discarded. Keep declarations before claims. Use short case-sensitive identifiers starting with an ASCII letter, followed by letters, digits or underscores, up to 28 characters in the context grammar. Normal board vocabulary checks also apply.
- Declare one `context` name. The four `roles` name disjoint types for agents, events, places and records in that order. The frame contains an observer, site, reference record, start and end. The first three must be declared objects of the proper types. The observer anchors the frame. Another declared agent can state an intention or give a rating.
- Define types and objects as on the board. A type may extend a parent. For instance, add `type VesselEvent diamond extends Event` and `object Dock VesselEvent` before the claims. No name implicitly creates an object.
- Give each allowed binary relation a kind, local name, source type and target type. The kinds `time` and `cause` join events. The kind `intent` joins an agent to an event. The ordinary `link` accepts any declared endpoint types. Narrower types are allowed. Add `allow probability`, `allow if` and `allow confidence` separately when needed.
- Use `at EVENT INSTANT` for a single timestamp. Times are minute-precision ISO instants with Z or a fixed UTC offset. They are compared in UTC. Start must precede end. Both boundaries admit events. The time relation expresses strict precedence. Both events must be stamped and supported precedence must agree with their order. A timestamp by itself introduces no relation.
- Give every claim a unique local ID. Object and relation numbers are one-based declaration positions. If declarations move, regenerate the diagram and key together. Never join two frames by their numbers.

## Read and write the operators

| Form | Geometric reading | Effect |
|---|---|---|
| `say ID X R Y` or `deny ID X R Y` | Plus or cross beside a directed link | Adds support or explicit denial. Both signs may coexist. Neither sign means unresolved. |
| `say S1 Signal before Open` | Two ticks on an arrow | Strict order. Distances on the line carry no duration. |
| `say S2 Signal triggers Open` | Pulse on an arrow | An asserted causal relation. Establishing causality requires justification outside this grammar. |
| `chance ID EVENT P [given EVENT]` | A ring and exact number, then an event or a pair separated by a vertical bar | P is an event probability. Read S3 as P(Leave given Open) = 0.72. No unconditional probability of Leave follows. |
| `say S4 Noor intends Leave` | A broken arrow ending in a target | A directed intention. It supplies no evidence of departure. |
| `if ID X R Y -> A Q B` | A double arrow between two brackets | Support for the left relation adds support for the right relation. A plain arrow represents an ordinary link such as permits. |
| `confidence ID AGENT STATEMENT LEVEL` | Steps from the rater to a statement ID | One integer from 0 through 5, ordered from no confidence to highest confidence. A missing rating remains unreported. |

Rules in Context have one positive, fully specified premise and one positive, fully specified conclusion. They can chain. A rule supplies neither premise nor converse. A denial alone cannot activate a positive premise. When both signs are present, its support can activate the rule. Editing a rule reverses or changes the claim itself. A valid deduction preserves the rule and adds the licensed consequence. The board language in ENGINE.md supports additional rule forms.

Probability accepts decimals or fractions in [0,1] up to 18 input characters and 22 displayed characters. The figure approximates the fraction by area. The number is authoritative. Conditioning on a declared zero-probability event is rejected. Self-conditioning requires one. Other consistency constraints, dependence and calibration are outside this annotation layer. A confidence rating may refer to any identified non-rating statement, including a rule. A rating of four has no percentage equivalent. Review any rating after changing the claim it names.

## Reversible files

**Save context** writes the accepted normalized text. **Save diagram** writes a structured SVG, with the key and an encoded packet. Diagram only omits the controlled captions. The key remains available in both exports. **Open context** reads either file. An edited draft must be applied or restored first. The PNG is an illustration for reading.

Run this example from the extracted folder with Node.js.

```js
const {Iconic, Signs} = require('./engine/pari.js')
const doc = Iconic.parse(Iconic.sample)
const drawing = Signs.sheet(doc.packet, 'icons')
const restored = Signs.read(drawing)
console.log(doc.text === restored.text)
console.log(restored.packet.marks)
```

The packet holds a normalized declaration list called `header` and a list called `marks`. Each edge has the form `[geometry, object, relation, object]`, where the geometry is ticks, pulse, target or shaft. An assertion uses `[id, "+", edge]` and denial uses `[id, "×", edge]`. The other marks are `[id, "gate", premise, conclusion]`, `[id, "sector", event, literal, conditionOrZero]` and `[id, "steps", rater, statementId, level]`. The decoder reconstructs the statements from these indices and checks them against the key.

On SVG import, Pari checks that redrawing the packet reproduces the supplied graphic. Reformatting the SVG in another editor can break that check. It provides a consistency check only. It cannot authenticate authorship, read freehand diagrams or establish that a reader interpreted the symbols correctly.

## Scope in this release

One context contains one frame and 1–48 claims, up to 60,000 characters, fewer than 1,024 normalized lines and fewer than 256 characters per normalized line. Board limits also apply. Frames have no automatic translation between observers. Context supports no nested conditionals or general causal simulation.

The `source` and `model` fields give the relational projection used by **Copy links and rules to board**. This operation replaces the current board. Save any existing work first. Only the complete context retains reference information, statement identifiers, event probabilities and confidence ratings together. A probability or a confidence annotation never silently creates a board fact. Use Numbers for explicit calculations and threshold tests.
