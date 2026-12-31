# Volunteer exercise | Interpreting Pari 0.9 checks

**Protocol only. No participants have been tested.** Use locally with volunteers who agree to take part and can stop at any time. Explain that the exercise evaluates the notation. Use a random session ID. Avoid names or contact details in the response log. Keep responses local. Agree on retention and deletion before starting.

## Facilitator setup

Open Pari-0.9.html and select Validate. Give everyone the same introduction using Schedule. Explain what a probability bar, a cut arrow, an open dot and a filled dot mean. Show how to choose an agent. Do not reveal the following answers. Show only the current task and model panel, hiding the verdict above and any check feedback below until the volunteer has committed an answer. For a stricter comparison crop the panel above the checks and hide its top status area too. In Words, withhold the check paragraphs. The workbench gives automatic feedback, so this is a facilitator-led usability pilot.

Rotate three formats across the first three tasks. Use Words, Diagram, Fused for one group, Diagram, Fused, Words for a second and Fused, Words, Diagram for a third. Reverse task order for half of each group. Give no individual the same task twice. Mode changes the view of the panel, and the Diagram condition retains names and numerical labels. Run the final two transfer tasks with the whole workbench available.

## Participant prompts

1. **Boundary.** Compare First and Second. Do their probabilities agree? Would the two tests always return the same answer? If your answers differ, give an example.
2. **Harbour.** Focus on Noor. Predict whether the chance of departure is higher after observing the open gate or forcing it open. Explain which incoming links survive. The facilitator may show the two views without their check results.
3. **Messages.** Select Ivo. How many distinct batches inform his prediction? Describe what would happen if the direct path from Noor were removed while Bea could still relay.
4. **Gate rule.** Reverse Passage. Check the round trip. Explain how these results can coexist. Describe a case that the new rule allows and Safety rejects.
5. **Local plans.** Add the instruction for Ada observe Roster Staff. Predict who should update. Which check fails, and what do you think that failure tells us?

## Scoring key | Keep separate

Award one point for the answer and one for the explanation. Record response time before feedback and confidence from 1 to 5. Preserve the original response when debriefing. Allow “unsure”.

| Task | Answer | Explanation |
|---|---|---|
| 1 | Both probabilities equal 2/5. The predicates differ. | At 6 the inclusive predicate is true and the strict predicate false. |
| 2 | Observing gives 15/17 and forcing gives 3/4. | Observing selects cases. Forcing removes the original inputs to Open. |
| 3 | Two batches. The prediction stays 11/19. | Dock is counted once by ID and the relayed path remains available. |
| 4 | The representation round trip passes and Safety fails. | 01 means a closed gate and departure. Both readings can reproduce a wrong rule. |
| 5 | Ada moves to 3/4 and Bo stays at 7/8. | The private observation changes Ada's cases. Joint still expects the original 3/8. |

Use Validation-responses.csv. Report task-level accuracy, time and confidence with sample sizes and missing responses. Keep the two transfer tasks separate. Code error types in advance, such as boundary confusion, observation versus action, or duplicate evidence. Compare which wrong interpretations recur across formats for the same task. This design cannot measure within-person error overlap. A follow-up should use matched alternate items across all modes per person, randomize order and estimate joint error rates with uncertainty. Do not pool this pilot with earlier exercises or treat software results as responses.
