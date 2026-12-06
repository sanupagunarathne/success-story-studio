// Development source only. This specifies narration/evidence, never scenes or assets.
export const story = {
  topic: 'The prototype that learned to listen — original fictional development story',
  narration: 'The first prototype looked ready. Then the water stopped. In a small community greenhouse, two friends had built a device to carry water to young plants. They had spent their evenings adding parts, certain that one more improvement would make it work. But the plants were still waiting. Instead of hiding the failure, they opened the machine and watched what happened. One friend turned the handle slowly. The other followed the water along the tube. Together, they found a connection that slipped whenever the mechanism moved. Their next version was simpler. They removed the extra parts, held the connection steady, and tried again. This time, water reached the roots. They kept testing, listening, and changing one thing at a time. Soon, a neighbour joined them, bringing a different question and another pair of hands. The little device was still imperfect, but now the team understood it. What began as a machine they wanted to finish became a process they could share. The most useful thing they built was a way to learn together.',
  voice: 'am_adam', speed: .85,
  narrationMode: 'original-fictional-development', status: 'development-review-required',
  aiReviewPassed: false, manualFactReviewRequired: true,
  claims: [{ id: 'fictional-premise', text: 'All people, events, device behaviour and outcomes in this narration are invented for software acceptance testing.', sourceIds: ['author-premise'] }],
  sources: [{ id: 'author-premise', type: 'original-fiction', text: 'Original development narration authored for Success Story Studio Phase 5. No external historical, scientific performance or commercial claims are made.' }],
  warnings: ['Fictional development story, not a verified real success story.', 'Visual metaphors and procedural objects require editorial review.', 'Technical completion does not grant publication approval.'],
};
