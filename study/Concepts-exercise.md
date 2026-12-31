# Does a shared concept help readers?

**Volunteer pilot protocol. No human results.** The accompanying software test uses a simulated clock and scripted answers. Keep this page and the answer key away from volunteers.

Use `Concepts-study.html` in this folder. It runs offline. Only the volunteer decides whether to download and share responses. There is no server, persistent storage or automatic submission.

## Before recruitment

The question is whether using a shared concept changes the accuracy and speed of predicting two Boolean outputs. Each person reads four different excerpts, once each. Each excerpt contains two rules with the same three-part condition, including a negation, followed by independent additional facts. All four versions of an excerpt have identical conditions and assignments. The named abbreviation is deliberately neutral. The labelled drawings use Pari's geometric renderer.

| Code | Representation | Shared expression |
| --- | --- | --- |
| T | Text | Written in full twice |
| C | Text | Named once and referenced twice |
| G | Labelled geometry | Drawn in full twice |
| H | Labelled geometry | Defined once and referenced by symbol twice |

Recruit willing adults and explain the purpose, voluntary nature, intended use, file handling and retention before starting. Use comparable screens and settings. Shuffle the numbers 1–16 once per block and assign them in order, one per volunteer. Each block crosses four rotations of item order with four condition sequences, balancing the position of each condition, each item by condition and immediate condition transitions. One complete block is a useful feasibility check. It provides little precision for individual effects. Record incomplete schedules separately.

## Run a session

1. Give the person the HTML alone and their schedule number. Ask them to read the worked practice, then proceed without assistance. Let them decline or stop at any time.
2. Each press of **Reveal item and start timer** displays the assignment, both rules and any definition together. The person chooses which outputs hold and rates confidence from 1 to 5. Recording ends the timer. Pauses between items and practice are excluded. No correctness feedback is given.
3. After four answers, the person may save their CSV. The blank CSV button on the opening page produces the same header. Keep returned files separate, assigning a new anonymous file code before combining files. A schedule number can recur across blocks. Avoid collecting identifying details. Note interruptions separately. Ask after completion which part of the notation was hardest to interpret.

## Researcher's key

| Item | Outputs in order | CSV answer | Basis |
| --- | --- | --- | --- |
| A | Front, Vault | first | Eligible and early, no escort |
| B | Bud, Fruit | neither | Frost defeats the shared condition |
| C | Lamp, Fan | second | Timer off, motion present |
| D | Board, Dine | both | Both additional facts hold |

## Scoring and interpretation

Check that each file contains positions 1–4 in order and each item and condition once. Score a response as 1 for an exact match to the item key and 0 otherwise. Keep all complete files for accuracy. Report counts of incomplete files and interruptions. The primary descriptive contrast per person is the mean of C and H accuracy minus the mean of T and G accuracy. Average these paired differences across people. Report separate C minus T and H minus G contrasts and per-condition counts.

For timing, convert `elapsed_ms` to seconds. Report median paired differences for C minus T and H minus G, using uninterrupted pairs, with counts and a sensitivity check using pairs with both answers correct. Report confidence distributions and high-confidence errors (ratings 4 or 5). The timer includes confidence selection, rendering and any distraction during a trial. Consider speed and errors together.

Practice can affect later responses. Each condition has only one item per person. These excerpts test immediate decoding of a supplied abstraction. They cannot establish whether a reader would discover the pattern, retain the vocabulary or understand a larger model. Revise confusing instructions before a larger independent study.
