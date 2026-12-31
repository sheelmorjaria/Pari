# What changes when the relay is set?

**Researcher’s protocol and scoring key for Pari 0.20**

Give each volunteer only **Understanding-study.html** and the assigned schedule number. Keep this protocol separate. The supplied **Understanding-responses.csv** contains just the header. All development checks used simulated controls, responses and a simulated clock. Human performance and live browser layout remain unmeasured.

## Question

Can a reader use the same mechanism to predict both ordinary operation and the outcome of a direct intervention? Does a combined geometric and symbolic representation improve performance compared with either form alone?

Each reader sees 12 scored items. Every item displays a complete circuit. Given inputs A and B, the reader predicts Y in ordinary operation. The second prediction uses the same inputs with a prescribed value of M. The practice item shows all three formats and explains the calculation. The scored trials have no feedback.

The items form six matched pairs. Within each pair the two circuits produce identical M and Y in ordinary operation for every A and B. They disagree when M is set directly in the named context. A reader who memorises only the ordinary input and output pairs lacks the information to distinguish the circuits on the second question.

| Format | What appears |
|---|---|
| T | A symbolic declaration with the table arranged by input pair |
| G | A labelled geometric sign with three grids |
| D | The same sign and declaration together |

Every form supplies exactly the same two functions. The geometry uses named roles and binary numerals, with the values redundantly encoded in shapes. An accessible text description repeats the declaration. Record accommodations and consider analysing screen-reader sessions separately. The forms take different amounts of screen space. Scrolling and display size may affect response time.

## Reading a circuit

The roles are A for Switch, B for Power, M for Relay and Y for Lamp. The circuit tables take precedence over a reader’s real-world intuitions about those names. Each variable is binary. There is no timing, feedback or measurement noise.

1. Locate the given input pair A and B. In the diagram, the top row is A = 0 and the left column is B = 0. The position is the same in each grid. A square means zero and a circle means one.
2. Find the ordinary relay value in the M column of the declaration or the first grid of the sign. Find Y using that value of M. Both representations have separate columns or grids for M = 0 and M = 1.
3. Keep A and B fixed. Replace the ordinary M value with the value prescribed in the second question. Read Y from the corresponding column or grid. The Y table remains unchanged.
4. In this exercise every intervention sets M to the opposite of the natural value at that input. Half of the forced outputs stay the same. Do not tell participants these balance properties or the pairing before testing.

For example, in the practice circuit, A = 0 and B = 1 pick the upper-right cell. M is naturally 0, so Y is 0. Setting M to 1 changes Y to 1.

## Running a session

1. Explain what is collected, who can see the data, its intended use and when files will be deleted. Work with willing adult volunteers. Participation and returning the file are voluntary. No name is requested. Keep any participant codes separate from the exported file.
2. Shuffle schedules 1 through 36 before each block. Assign the next unused number before the session, independently of reading ability. Record withdrawals and incomplete blocks. Schedule balance alone does not establish statistical power.
3. Use comparable desktop displays and zoom. Have each reader inspect all three practice formats. Check that the distinction between an ordinary reading and a forced value is clear. Avoid explaining the scored trials as the session proceeds.
4. Each item timer starts on reveal and ends on submission of both answers and a joint confidence rating. There is no time limit. Rest between items is untimed. If the page becomes hidden during an item, that row gets an interruption flag. A visible page cannot establish sustained attention. Ask about display issues and distractions after testing.
5. Let the volunteer choose whether to save and share a CSV. Stopping discards answers still on the page. A file previously saved on the device remains there. Store returns under distinct participant codes, since schedule numbers repeat across blocks.

## Scoring key

In the input column the first digit is A and the second B. The two response columns hold separate binary answers. The final column gives all four Y values in ordinary operation, in input order 00, 01, 10, 11. Preserve leading zeros when reading bit strings.

| Item | Input | Natural M | Set M | Ordinary Y | Forced Y | Matched item | All ordinary Y |
|---|---|---|---|---|---|---|---|
| A · Orchard | 00 | 0 | 1 | 0 | 0 | F | 0111 |
| B · Harbour | 01 | 0 | 1 | 0 | 1 | I | 0010 |
| C · Grove | 11 | 0 | 1 | 1 | 0 | H | 0001 |
| D · Transit | 00 | 1 | 0 | 1 | 1 | K | 1001 |
| E · Coast | 10 | 1 | 0 | 0 | 0 | J | 1100 |
| F · Weather | 00 | 0 | 1 | 0 | 1 | A | 0111 |
| G · Studio | 11 | 1 | 0 | 1 | 0 | L | 0001 |
| H · Garden | 11 | 0 | 1 | 1 | 1 | C | 0001 |
| I · Summit | 01 | 0 | 1 | 0 | 0 | B | 0010 |
| J · Foundry | 10 | 1 | 0 | 0 | 1 | E | 1100 |
| K · Aviary | 00 | 1 | 0 | 1 | 0 | D | 1001 |
| L · Night | 11 | 1 | 0 | 1 | 1 | G | 0001 |

Within each pair only one entry in the eight-entry Y mechanism changes. That entry is the output under the specified forced relay value. For instance A and F agree on every ordinary input and produce zero at 00. Forcing the relay to one at that input leaves Y at zero in A and makes it one in F.

## Allocation and balance

Index A through L from 0 to 11. Divide the assigned number minus 1 by 3, taking integer quotient n and remainder r. Add n modulo 12 to every entry in 0, 1, 11, 2, 10, 3, 9, 4, 8, 5, 7, 6 to obtain item order. For format order, start with TGDTDGTDGDTG. Use 0, 1, 2 for T, G, D. Negate the codes when n is odd, then add r and reduce modulo 3. Schedule 1 gives ABLCKDJEIFHG in formats TGDTDGTDGDTG.

Each reader gets four trials in each format, one per answer combination 00, 01, 10 and 11. Six interventions set M to zero and six set it to one. Across one block, every item occurs once per format and position. Each ordered pair of distinct items occurs three times as neighbours. Each ordered pair of distinct formats occurs 66 times as neighbours. Successive formats differ. Item difficulty and placement of matched pairs can still vary within a participant’s session.

## Analysis plan

Use **Understanding-responses.csv** as the blank schema. Check that one file has a single assigned schedule, 12 unique positions, the expected item and format at each position, binary responses, confidence from 1 to 5, nonnegative elapsed milliseconds and interruption codes of 0 or 1. Keep raw files, document exclusions and avoid replacing missing responses with simulations.

The proposed primary outcome is both answers correct on the same trial. For each participant and format, divide the number of jointly correct trials by four. Compare D minus T and D minus G with paired uncertainty intervals. Resample participants as units so repeated judgements remain together. Report the number of participants, exclusions, incomplete blocks and item and order effects. Include interrupted trials in the primary accuracy measure.

As secondary outcomes, report ordinary and forced accuracy separately, plus forced errors after a correct ordinary response. Report how often a reader gets both forced answers right within a matched pair, with the ordinary answers correct on both. A pair can cross formats, so keep those pair summaries separate from single-format estimates. Check systematic copying or inversion of the ordinary answer and errors at high confidence. Compare each reader’s median time per format on uninterrupted trials. Also show times for jointly correct uninterrupted answers, including counts.

**Interpretation.** This tests whether readers can apply an explicitly supplied mechanism. Successful lookup, correct use of the switching rule and causal understanding can all yield the same two answers. The study cannot identify a private mental process or certify general understanding from accuracy alone. The four trials per format produce coarse estimates. A later study could remove the visible table, require a novel intervention design, elicit an explanation and test it against new outcomes. That would be a different task and needs fresh controls.

## Software checks

From the extracted engine folder run `node test-pilot20.js`. The test decodes the declarations and reconstructs the cells with SVG lettering removed and the four names supplied as the vocabulary key. It independently recomputes both answers, confirms all six observationally matched pairs differ on the stated intervention, simulates 432 scored trials on 36 schedules, and checks timing, visibility flags, invalid answers, discard and voluntary download. No human responses were collected in these checks.
