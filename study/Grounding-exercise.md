# Can readers distinguish a changed translation from a changed rule?

**Volunteer protocol and researcher key.** Give each person only `Grounding-study.html` and a schedule number. Keep this document separate. This study runs locally. The included software tests use scripted responses and simulated time. No human responses or browser measurements are included.

## What the exercise measures

Each of four timed items describes a machine with two independent yes/no switches and two local sensor names. Earlier and later definitions are supplied. Every reader sees two items as text (T) and two in labelled geometry (G). Each item has the same meaning and questions in both formats. The material uses the workbench’s definition syntax and its actual geometric writer. A worked example introduces both formats.

The reader answers three distinct questions, in this order.

1. Did the sensor translation change? Compare the mapping of each letter to a switch and its polarity. A new listing order alone leaves the mapping intact.
2. Did the output rule over the shared switches change? Expand the sensor definitions and check whether at least one of the four possible switch settings yields a different output.
3. Is the later output yes for the particular switch setting in the question?

If later readings remain unresolved, judge each question across all readings. The answer is Undetermined only when they disagree. Confidence is a separate judgement. A person may be entirely confident that the evidence is insufficient.

## Running a session

1. Explain the purpose, who will see any responses, how the data will be used and when they will be deleted. Recruit willing adults. Participation, saving and sharing are voluntary. The form does not ask for identifying details.
2. Assign schedules 1 through 16 in shuffled blocks. A complete block crosses the four item orders ABDC, BCAD, CDBA and DACB with TTGG, TGGT, GGTT and GTTG. Every item occurs twice per position in each format. Each ordered pair of distinct items occurs four times in consecutive positions. Each ordered format pair occurs twelve times. This is a feasibility design with limited precision.
3. Keep desktop screen size and zoom comparable. Give the reader the single HTML file and assigned number. Allow time for the example. Ask them to work through the items independently. Offer no feedback about correctness. Rest between items is allowed.
4. The timer starts at reveal and includes reading, three answers, one confidence rating and confirmation. The interruption flag records if the page became hidden. Note layout problems and other interruptions separately. Readers may stop and discard the temporary record at any time. Any earlier voluntary downloads remain on their device.
5. After four items, the reader decides whether to save and share a CSV. The opening page also provides a blank CSV. Keep each returned file separate. Assign an anonymous file code before combining responses, since schedules recur across blocks. Keep a count of incomplete sessions. After recording, ask which changed symbols or rules caused confusion.

## Researcher’s answer key

Each code is in question order, with Y for yes, N for no and U for undetermined. The earlier and later columns describe the expanded rules over the switches.

| Item | Output | Earlier | Later | Setting asked | Code |
| --- | --- | --- | --- | --- | --- |
| A | Glow | Lamp AND NOT Open | Lamp AND NOT Open | Lamp yes, Open no | YNY |
| B | Run | Power AND NOT Flow | Power AND Flow | Power yes, Flow no | NYN |
| C | Alert | Heat AND Shade | NOT Heat AND Shade | Heat no, Shade yes | YYY |
| D | Chime | Fog AND NOT Cold | Same, or Cold AND NOT Fog | Fog yes, Cold yes | UUN |

In A the local names swap, and the output follows the swap, preserving the relation over the switches. In B the sensor list is reordered, with the only change in meaning coming from removing negation in the output. In C a sensor reverses polarity. The local output expression stays the same, yet its meaning over the switches changes. In D the observations include only matching switch values. Both a direct match and a swap fit. The first two questions have different answers under the two translations. At Fog yes and Cold yes both later rules give no, so the answer to question three is determinate. A single setting with different switch values and observed channels would separate them under the assumed deterministic translations.

## Scoring and interpretation

Check the header against the supplied blank schema. Expect four rows with positions 1–4 in order, each item appearing once, and the assigned schedule’s presentation order. Check that answers have exactly three valid letters, confidence runs from 1 through 5, elapsed milliseconds are nonnegative and interrupted is zero or one. Preserve raw files and document exclusions.

The primary outcome is correct identification of both translation and rule change in an item. Score one when the first two letters both match and zero otherwise. Compute each reader’s mean score in G minus their mean in T. Report the mean paired difference across complete readers, with the number of readers and scores by item and format. Retain interrupted items in primary accuracy. Secondary outcomes include each individual answer, exact recovery of all three positions, and rates of confident error at ratings 4 or 5.

For time, convert milliseconds to seconds and compare paired reader medians for G and T. Exclude interrupted responses from timing and report the number of usable pairs. Repeat for correctly distinguished changes only. Separate the uncertain item D when interpreting any difference. Its distinctive layout and extra reading could change both response time and uncertainty judgements. Each change pattern has a single example and the items differ in length and vocabulary. A larger study should add further uncertain items with a mix of determinate and indeterminate questions, and independently vary topic, polarity and change type.

This short exercise tests interpretation of supplied candidate meanings. It does not measure how readily a person invents a concept, identifies a real sensor, retains vocabulary or negotiates an alignment in conversation.
