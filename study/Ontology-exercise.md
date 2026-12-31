# Can readers recover a meaning through several definitions?

**Volunteer protocol and researcher key.** Give volunteers only `Ontology-study.html`. The study is offline. Keep this key separate. No human observations are included. The scripted software checks simulate controls and time and compare the drawings with the language.

## What the task measures

Each item presents two rules and names one target output. To reconstruct the target’s condition, the reader classifies each of five independent inputs as required yes, required no or either. Only one classification vector is correct. The second rule introduces a possible source of confusion. A guess based on the appearance of a shared sign can fail if the reader misses which final input belongs to the target.

| Code | Presentation | Meaning shown |
| --- | --- | --- |
| T | Text | Both rules expanded |
| C | Text | Three named definitions and two shorter rules |
| G | Labelled geometry | Both rules expanded |
| H | Labelled geometry | Three signed definitions and two shorter rules |

For each item the underlying expressions and response order stay the same in all four conditions. Each of the two outputs has four requirements. The shared Core definition has two inputs. Link refers to Core and adds one input. Peak refers to Link and adds another. One output uses Peak. Its companion uses Link with a different final input. The drawings come from the same geometric grammar as the workbench. The signs can change between items. This exercise uses supplied names and signs, without asking readers to invent them.

## Preparing a session

1. Explain the purpose to willing adult volunteers. State who will see the response files, how they will be used and how long they will be kept. Participation, download and sharing are optional. Collect no names or contact details in response files.
2. Assign schedules 1 through 16 in shuffled blocks. One complete block crosses four rotations of item order with four balanced presentation orders. Each item appears once in each position under each presentation. Each presentation immediately precedes each other presentation four times per block. Keep a count of incomplete sessions. A block is a feasibility exercise with limited precision.
3. Use comparable desktop displays and record any reading or display problems separately. Give each person just the HTML and their assigned number. Ask them to work through the example, then proceed without help. Show no answer key or feedback during the four timed items.
4. Timing starts at reveal. It includes reading, selecting five values, rating confidence and confirming. Rest is possible between items. The interrupted field records if the page was hidden during an item. Record other observed interruptions separately. Stop and discard clears the responses still held by the page. Files already downloaded remain on the device.
5. At the end, volunteers decide whether to save and return their CSV. The opening screen offers a blank CSV. Assign each returned file a new anonymous code before combining data. A schedule repeats across blocks. After responses are recorded, ask where the reader encountered uncertainty and which definition they followed first.

## Researcher’s answer key

Each five-letter answer follows the **displayed input order**. Y means required yes, N means required no and F means either value works. Depth counts definitions on the longest path from the target to a primitive in the nested form.

| Item | Target | Depth | Inputs in response order | Answer |
| --- | --- | --- | --- | --- |
| A | Entry | 3 | Banned, Trained, Escort, Badge, Locked | NYFYN |
| B | Bloom | 2 | Water, Frost, Light, Wind, Heat | YNYNF |
| C | Lamp | 2 | Power, Timer, Fault, Spare, Cut | YYNFN |
| D | Ride | 3 | Seat, Check, Closed, Lost, Pass | YFNNY |

## Scoring

Check each CSV for four ordered positions, each item once, each presentation once, response codes of length five, confidence from 1 through 5, nonnegative elapsed milliseconds and a binary interruption flag. Preserve the raw files. Mark unusable records and document exclusions.

Use exact recovery as the primary outcome. Score 1 if all five positions match, otherwise 0. Compare each person’s mean for C and H against their mean for T and G. Also report separate paired differences C minus T and H minus G. Give the mean paired differences across people and the counts for each presentation. Keep interrupted items in the primary accuracy analysis. As a secondary analysis, count incorrect primitive positions and note whether errors concern negation or relevance.

Convert milliseconds to seconds and compare paired median time differences, excluding a time pair if either item was interrupted. Report pair counts and repeat for pairs where both answers were correct. Inspect confidence on errors, especially ratings of 4 or 5. No single time or length measure establishes comprehension.

There is only one observation per presentation per reader. Items differ in their vocabulary, and target depth is tied to item identity. The design cannot isolate a causal effect of depth. It tests immediate recovery with labelled drawings and supplied explanations. Retention, spontaneous concept discovery and transfer across agents would need additional tasks.
