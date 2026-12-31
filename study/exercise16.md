# Which changes can a reader see?

**Researcher’s protocol and scoring key for Pari 0.16**

Give a volunteer only **Receipt-study.html** and their assigned schedule number. Keep this file separate. The included software test uses scripted responses and a simulated clock. There are no participant data. No reading advantage has been measured.

## What the study tests

A signal log can distinguish two receipts even when a shortened message makes them look identical. A different loss occurs when the message retains both receivers yet fails to preserve which receiver belongs to which receipt. Can readers recognise each failure? Does the combination of sentences and labelled diagrams improve that judgement?

Every item contains two original receipts, a possible third receipt and a list of fields to send. Each receipt records its unique ID, the sender, the receiver, a time tick and signal strength. The strength is a measured level. The message projects the receipts onto the listed fields, removes duplicate entries and ignores order. The two questions independently compare altered logs with the original message.

1. **Addition** tests sensitivity to another event. Add R3 to R1 and R2. The message changes exactly when R3 gives an entry absent from the original set.
2. **Exchange** tests sensitivity to attribution. Start from R1 and R2 alone. Swap their receivers while keeping the other fields fixed. In all items the two receivers differ. Swapping them changes the message exactly when it sends the receiver and at least one other field distinguishes R1 from R2.

The two original receipts and the candidate third receipt appear in a single presentation format for each item. The field list, questions and controls are constant.

| Code | Presentation | How to read one receipt |
| --- | --- | --- |
| T | Sentence | The ID and tick precede the sender, receiver and signal level. |
| G | Labelled diagram | The circle carries the ID. The arrow runs from sender to receiver with the tick above. A bar and percentage give the level. |
| D | Both forms | Each diagram and the sentence below it describe one receipt. |

The study concerns labelled diagrams and controlled sentences. The pictures retain printed values and have text alternatives. A participant using a screen reader will encounter a different contrast between conditions. Describe any accessibility adaptations and analyse those conditions separately where appropriate. A combined display uses more vertical space. It could improve accuracy while increasing reading time.

## How to run a session

1. Explain the purpose to willing adult volunteers, along with what is recorded, who will see it, how the responses will be used and when they will be deleted. Participation, saving and returning the file are optional. The page asks for no name and sends no data.
2. Randomly order schedules 1 through 36 within each block. Assign the next unused schedule before a participant starts. Keep the assignment independent of expected reading ability. Repeat with a new shuffle for a later block. Report partial blocks and dropouts. A full block is a balancing device and gives no guarantee of adequate statistical power.
3. Use comparable desktop displays and zoom. Let the participant read the instructions and open all three versions of the worked example. With sender, receiver and tick retained, the extra receipt repeats West to East at tick 2. Swapping receivers makes the tick 2 destination Hill. Give no feedback during the 12 scored items.
4. Each item starts when the participant reveals it. The timer includes reading, answering both questions, rating confidence and confirming. Rest between items is untimed. The interruption flag can detect a hidden page but misses many other distractions. Ask about scrolling, clarity and strategies after the final item.
5. Let the volunteer decide whether to download and return a CSV. Stopping clears the page’s temporary response list. Saved files remain on the device. Store each returned file separately under a participant code. A schedule is reused across blocks and cannot serve as a unique participant code.

## Schedule and balance

The 12 item labels A through L correspond to integers 0 through 11. Subtract 1 from the assigned schedule and divide by 3. Call the integer quotient n and the remainder r. Add n modulo 12 to each index in the list 0, 1, 11, 2, 10, 3, 9, 4, 8, 5, 7, 6. This gives the item order.

For the format order, start with TGDTDGTDGDTG. Convert T, G, D to 0, 1, 2 respectively. Negate the codes if n is odd, add r, then reduce modulo 3 and convert back to letters. Schedule 1 gives ABLCKDJEIFHG in formats TGDTDGTDGDTG.

Each participant sees four items in each format and encounters all four answer pairs exactly once per format. In a complete block, each item appears in each format at each position once. Each distinct ordered pair of items occurs three times in neighbouring positions. Each ordered pair of different formats occurs 66 times. Adjacent formats always differ.

## Scoring key

Y means the message changes. N means it stays the same. Score the addition and exchange answers separately before computing the joint score.

| Item | Fields kept | Add | Swap | Why |
| --- | --- | :---: | :---: | --- |
| A · Orchard | Sender, receiver, level | Y | Y | The extra level is new. The original levels distinguish destinations. |
| B · Harbour | Sender, receiver | N | N | The extra link already exists. The two original links trade places. |
| C · Grove | Sender, level | Y | N | The extra level is new. Destinations are omitted. |
| D · Transit | Sender, receiver, tick | N | Y | R3 repeats a route and tick. The ticks distinguish destinations. |
| E · Coast | Sender, receiver, ID | Y | Y | R3 has a fresh ID. Each original ID keeps a destination. |
| F · Weather | Sender, level | N | N | R3 repeats R2’s sent fields. Destinations are omitted. |
| G · Studio | Sender, receiver, tick | Y | N | The extra tick is new. Both originals share a sender and tick. |
| H · Garden | Sender, receiver, level | N | Y | R3 repeats R2’s sent fields. The original levels differ. |
| I · Summit | Sender, receiver, tick | Y | Y | R3 adds a new destination and tick pairing. The original ticks differ. |
| J · Foundry | Sender, receiver, level | N | N | R3 repeats R2’s sent fields. Both originals share sender and level. |
| K · Aviary | Sender, ID | Y | N | A fresh ID adds an entry. Destinations are omitted. |
| L · Night | Sender, receiver | N | Y | R3 repeats an existing route. The original senders differ. |

For a concrete comparison, B sends Port to Dock and Port to Pier. R3 adds a Port to Pier receipt, which leaves the message unchanged. Swapping destinations leaves those same routes. L also sends only the two station fields. Its original routes are Moon to Star and Sun to Mars. The swap creates Moon to Mars and Sun to Star. The different senders preserve the distinction.

## Response checks and analysis

Use **Receipt-responses.csv** as the blank schema. Require 12 records per completed session, a single schedule, positions 1 through 12 exactly once, the correct item and format at each position, Y or N in both answer columns, confidence 1 through 5, nonnegative elapsed milliseconds and interruption 0 or 1. Keep the raw files. Report and justify any exclusions.

The proposed primary outcome is whether **both answers are correct** on an item. For each reader, divide correct pairs by four separately for T, G and D. Report paired differences D minus T and D minus G with uncertainty intervals. Resample whole readers to preserve the pairing. Report item counts, reader counts and results by item and presentation position. Retain interrupted trials for the main accuracy calculation.

Secondary outcomes include addition accuracy, exchange accuracy, errors at confidence 4 or 5, and how often readers say an unchanged message changed. For exchanges, distinguish omitted destinations in C, F and K from lost associations despite retained destinations in B, G and J. For speed, compare paired per-reader median times by format after excluding interrupted trials. Also summarise times on jointly correct trials and report usable pair counts.

This is a feasibility pilot. Four items per format give coarse estimates. A difference can reflect reading order, familiarisation, layout, or redundancy. The two questions are always asked in the same order. A larger replication could independently vary the number of records, field combinations, practice order and the order of the two questions.

## Software check

From the kit’s engine directory run `node test-pilot16.js`. The test reads the HTML, reconstructs both presentations from visible elements, compares their content, independently calculates the two changes, checks the engine’s set projections and exercises all 36 schedules. It simulates 432 item submissions, including timing, interruption, malformed answers, export and discard. This verifies the controls with synthetic responses. Human comprehension and accessibility require separate observation.
