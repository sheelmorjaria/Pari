# Pari 0.7 • A geometry of contexts

**Start with one question.** Can Ivo believe the boat left while also believing that Noor believes it stayed? Open Worlds, select Harbour and follow Leave. The shared record denies departure, Tide derives it in an alternative, Route describes a plan, Tower supports it as Ivo’s belief and Echo denies it within the belief Ivo attributes to Noor. These claims can coexist. Only opposite signs in the same frame count as a local conflict.

The workbench and the included Node module use the same operator tree. The Fused view draws marks with their readings. Diagram removes redundant captions and keeps the identifying labels. Words uses controlled expressions and an ordered path for the surrounding operators. Edit the tree with the controls, or edit its full source below the drawing. **Apply text** validates the whole tree, including inactive branches. **Restore accepted text** abandons an unapplied draft. Undo and Redo act on accepted edits. Save before closing the page.

## Structure and meaning

A document has one shared key K and a finite rooted tree. K declares types, their hierarchy, individuals, typed binary relations and permissions. Each node contains a unique frame ID, a kind, an optional holder, an optional condition, coordinates, local statements and an ordered list of children. The coordinates name an observer, site, source and closed time interval. Read the path of operators from root to leaf.

| Construction | Reading | Geometric mark |
|---|---|---|
| Record | Evidence in this account of what happened | Solid outer border and ledger |
| Possible | Assume this named alternative | Clipped corners and dashes |
| Plan | An agent intends the enclosed outcome | Target and broken side line |
| Belief | An agent believes the enclosed content | Double rounded border |
| Report | Someone reports this account | Eye and vertical line |
| Boundary condition | Attribute this belief only when the parent meets the condition | Diamond on the border |
| Local rule | A signed premise supplies a signed conclusion here | Arrow between two brackets |
| Import | Take the current signs of one event from the immediate parent | Arrow across a bar |

A record need not be correct or complete. A possible frame is a scenario proposed by the author. The solver does not decide real-world feasibility or search every possible world. A claim in a plan describes an intended state. A denial there describes an intended non-occurrence. Missing intention and intending the opposite are different. A denial within a belief represents belief in a negative proposition. Lack of belief and disbelief are different. A report need not be endorsed by its speaker.

In the following notation, B(a, p) means the belief attributed to a, and p ⇒ q is a local forward rule. A condition on a border is written as G(p, frame). These are explanatory abbreviations.

- B(Ivo, B(Noor, ¬Leave)) is Ivo’s attribution. It establishes neither B(Noor, ¬Leave) at the root nor ¬Leave at the root.
- B(Ivo, Open ⇒ Leave) puts the rule inside Ivo’s frame. To use the rule, Open needs local support.
- G(Open, B(Ivo, Leave)) tests the parent’s Open. When enabled, Ivo’s frame contains support for Leave. The attribution supplies no support for Leave outside it.

A rule with no supported premise may remain meaningful inside an active frame. A failed boundary condition leaves the entire branch inactive. The two constructions are deliberately distinct.

## Evidence and evaluation

A local event or link has an independent support bit and denial bit. Repeating the same evidence through two sources cannot increase its strength. No fact follows merely because an unrelated claim is disputed.

| Positive bit | Negative bit | Local reading | Open positive boundary | Open negative boundary |
|---|---|---|---|---|
| 0 | 0 | Unresolved | No | No |
| 1 | 0 | Supported | Yes | No |
| 0 | 1 | Denied | No | Yes |
| 1 | 1 | Both signs | No | No |

For each node, the evaluator first resolves its reference frame. It takes the parent’s computed signs only for events explicitly named by a take mark. It joins those signs to its direct evidence, then computes the least closure under its local rules. A positive premise matches the support bit, including a conflict. A negative premise matches the denial bit. No contraposition, converse or inference from silence is used.

The root is active. A child is active exactly when its parent is active and either the child has no boundary condition or the immediate parent has only the requested sign. This conservative choice for boundaries is a design decision. Unlike local rules, a previously open boundary may close when contrary evidence arrives. A branch evaluates internally for inspection even when inactive. All its descendants remain inactive for attribution. **Inactive** is a scope state outside the four local evidence values.

Coordinates are inherited from the immediate parent unless explicitly fixed. Plan, report and belief set their own agent as observer. An inherited possible world also inherits the observer. A fixed child may choose a different interval and site. It need not be contained in the parent’s time interval. Logical nesting describes attribution, independent of time containment. All event timestamps must lie within their own frame. Time comparisons use UTC with minute precision. There is no automatic spatial transformation or conversion between different event identities.

Local event signs, relation evidence, rules, timestamps, probabilities and ratings stay local. No automatic copying to siblings or ancestors is permitted, even between frames of the same agent. A take instruction follows only the chosen event’s two signs in the immediate parent. It transfers no proof, timestamp, relationship or coordinate. The sender and receiver must mean the same named event. Review this assumption when moving a frame.

## Authoring

Begin with `context NAME`. Use one line per declaration or statement. Names use up to 28 ASCII letters, digits or underscores and start with a letter. Comments following # and blank lines are discarded. Use **Edit the language** to change types, add entities, define relation permissions or edit rules. The complete page-six example is also in scenarios/Station.worlds.txt.

```text
context Station
roles Agent Event Site Source
type Agent circle
type Event capsule
type Site hexagon
type Source box
object Ari Agent
object Bea Agent
object Hall Site
object Notes Source
object Flash Event
object Bell Event
allow occurs
allow belief
allow if
frame Ari Hall Notes 2027-01-01T08:00Z 2027-01-01T09:00Z
happens A Flash
scope View belief Bea when Flash
  happens B Bell
end
```

The root needs four disjoint role types in agent, event, place, source order. Declare every object, including the observer, site and source. Give the root a frame and list all permissions once in the shared key. The `allow occurs` permission enables event statements. Enable `allow possible`, `allow plan`, `allow belief`, `allow report` and `allow if` as needed.

| Syntax | Meaning |
|---|---|
| `scope Tide possible` | Add a hypothetical child |
| `scope Route plan Noor` | Add a plan for Noor |
| `scope Tower belief Ivo` | Add an attribution to Ivo |
| `scope Echo belief Noor when !Open` | Attribute to Noor only on unopposed denial of Open in the parent |
| `scope Account report Ivo` | Add a reported account |
| `frame Ivo Tower Radio 2027-01-01T08:00Z 2027-01-01T08:30Z` | Fix all five coordinates |
| `at Open 2027-01-01T08:07Z` | Set a local timestamp without asserting occurrence |
| `happens H Open` | State positive evidence here |
| `absent D Open` | Explicitly deny occurrence here |
| `if R Open -> Leave` | Use the local sign of Open to support Leave |
| `if R !Open -> !Leave` | Use denial of Open to deny Leave |
| `take Open` | Import the parent’s signs for Open, including later updates |
| `end` | Close the most recent nested frame |

Put local stamps before claims and complete local claims before the first child. A child begins with its optional frame line. Finish each child with end. IDs for frames are globally unique. Statement IDs are local. References to parent evidence use event names. Only a belief can have a boundary condition, which tests one signed event. Use a new scope to compose further operators.

The 0.6 grammar in CONTEXT.md remains available for `say`, `deny`, binary `if`, `chance` and `confidence` inside each frame. Binary rules and event rules have distinct operand types. Cross-category implications are outside this release. Confidence can refer to the local 0.6 statements, excluding other ratings. It cannot target an occurrence mark or a whole modal branch. A probability of one, an intention or a causal link never silently asserts an occurrence.

## Geometric edits and their readings

- Choose a frame from the picture or selector, then choose an event. The list follows it through the entire tree. **Where the evidence comes from** traces local rules and explicit imports. Direct signs are editable even when a branch is inactive. Clearing a direct sign leaves other proofs intact.
- **Reference frame** changes coordinates. A fixed descendant retains its coordinates when moved. Inheriting again restores the enclosing source, place and interval. The agent in a belief, report or plan remains its observer.
- **Add or move a frame** nests a new account inside the selection or moves an existing subtree. Moving the record, moving into a descendant or creating duplicate IDs is rejected. Reparenting changes the attribution and can change conditions, references and live imports.
- **Move condition to boundary** converts one local signed event rule in an otherwise empty leaf belief into a guarded belief containing the conclusion. **Move condition inside** is its inverse. This edit changes meaning. It does not prove either statement from the other. The inverse restores the original packet when nothing else changes.
- Switching views, exporting or reopening a valid file preserves the accepted tree. Rule application preserves the assumptions and adds only licensed consequences.

## File and API reference

Save text writes normalized source. Save diagram writes a structured SVG with a visible key and operator packet. In Words view, Save diagram uses the fused drawing. Diagram exports use the diagram form. Pari reads a packet, rebuilds its words, checks the frame types and operators, redraws the sheet and compares the whole SVG before accepting it. Reformatting in a drawing program can break this check. It is neither an image recognition method nor an authorship check.

The packet contains version 7, the shared key and a root. The root and all children contain box, id, agent, guard, frame, at, marks and children. Object indices start at one. An agent index or guard of zero means absent. Positive and negative indices encode the requested signs of events. A null frame indicates inheritance. The local marks use dot for a signed occurrence with an ID, arrow for a rule with an ID and signed operands, in for a parent event reference, and sign for a 0.6 mark. A fixed frame stores three object references followed by its two input instants. The normalized reading preserves literal offsets. Displayed times are UTC.

```js
const {Scopes, Atlas} = require('./engine/pari.js')
const d = Scopes.parse(Scopes.readings)
console.log(Scopes.status(d, 'Inside', 'Leave'))   // unknown
console.log(Scopes.status(d, 'Outside', 'Leave'))  // yes
const next = Scopes.alter(d, 'Readings', {op:'set', event:'Open', value:'both'})
console.log(Scopes.status(next, 'Outside', 'Leave'))       // inactive
console.log(Scopes.status(next, 'Outside', 'Leave', true)) // yes in preview
const svg = Atlas.sheet(next.packet, 'icons')
console.log(Atlas.read(svg).text === next.text)             // true
```

`Scopes.alter` accepts set, take, add, move, guard, shift, frame and inherit. It returns a new checked document. `Scopes.explain` gives a reading of the selected event. `Scopes.get` returns an individual node. Its model stores a local solver snapshot, including for inactive frames. Application code should check active status before using it. Internally the finite solver represents occurrences by a private event-to-site relation. The full tree carries the modal meaning. Combining local solver snapshots would lose that meaning.

**Limits.** Up to 32 frames, six levels below the root, 48 local statements and 240 total statements including imports. The normalized input has up to 60,000 characters, 1,000 nonempty lines and 250 characters per line. Solver limits also apply, including 128 objects and 128 relations. Enabling occurrences reserves one relation. There is no quantification over worlds, default knowledge of all record facts, automatic belief revision, multi-agent consensus or probability distribution across alternatives.

Use **Use current Context** to turn the accepted Context tab into a single record with the additional frame and occurrence permissions. Reading a compatible single-frame file directly preserves its own permissions. For an older file with unusual declaration order, load it into Context first. The Board, Context and Worlds editors are independent. The original seventeen packs retain their 0.6 identities.
