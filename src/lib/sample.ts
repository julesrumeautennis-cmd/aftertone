import type { Message, Result, Run } from './contracts'

const lines: [Message['platform'], string, Message['side'], string][] = [
  ['WhatsApp', '03-02T18:05', 'you', 'Found your blue mug. Do you want it back?'],
  ['WhatsApp', '03-02T18:09', 'ex', 'Keep it. You always made better coffee in it anyway.'],
  ['WhatsApp', '03-02T18:12', 'you', 'That was the mug doing all the work.'],
  ['Instagram', '03-05T22:20', 'ex', 'Our song just came on in the corner shop.'],
  ['Instagram', '03-05T22:24', 'you', 'Tell me you still did the terrible little dance.'],
  ['Instagram', '03-05T22:26', 'ex', 'Obviously. Some traditions survive us.'],
  ['WhatsApp', '03-08T10:12', 'you', 'Coffee on Saturday? The place with the wobbly table.'],
  ['WhatsApp', '03-08T12:46', 'ex', 'This weekend is a lot. Maybe another time.'],
  ['WhatsApp', '03-08T12:51', 'you', 'Sure. Let me know when works.'],
  ['Snapchat', '03-12T23:04', 'ex', 'I miss us sometimes.'],
  ['Snapchat', '03-12T23:11', 'you', 'I do too. Do you mean you want to try again?'],
  ['Snapchat', '03-12T23:18', 'ex', 'I mean I miss being able to tell you little things.'],
  ['WhatsApp', '03-16T15:09', 'you', 'Thursday after work? We could finally have that coffee.'],
  ['WhatsApp', '03-16T17:30', 'ex', 'I think meeting up would send the wrong message.'],
  ['WhatsApp', '03-16T17:41', 'you', 'Okay. I would rather you tell me straight.'],
  ['WhatsApp', '03-17T09:03', 'ex', 'I care about you. I don’t want to get back together.'],
  ['WhatsApp', '03-17T09:16', 'you', 'I hear you. I’m going to take a little space.'],
  ['WhatsApp', '03-17T09:20', 'ex', 'I understand. Take care of yourself, Jamie.'],
]
export const sampleRun: Run = {
  profile: { you: 'Jamie', ex: 'Alex', context: 'Ex-partners', language: 'en-US' },
  messages: lines.map(([platform, day, side, text]) => ({
    platform,
    at: '2026-' + day + ':00.000Z',
    side,
    text,
  })),
}
export const sampleResult: Result = {
  origin: { mode: 'sample', reader: null, writer: null, batches: 0, modelBatches: 0 },
  narrative: {
    call: 'no',
    headline: 'They miss the little things.',
    lead: 'Alex gave you two true sentences. They care about you. They also said they don’t want to get back together. The trouble started when you let the first sentence edit the second.',
    refs: [15],
    signals: [
      {
        title: 'A memory has a very low cover charge.',
        body: 'Alex brought up your song without being prompted. That is real warmth. A song also asks very little of either of you. It takes one text to revisit the corner shop and two people to show up on Saturday. Watch what happens when the conversation makes that jump.',
        refs: [3, 5, 6, 7],
      },
      {
        title: 'Coffee never makes the calendar.',
        body: 'You offered the wobbly table. When Saturday fell through, you left the next date open for Alex. Eight days later, you were still the one offering Thursday. Alex finally put words to the missing counteroffer. Meeting would imply something they did not want to promise.',
        refs: [6, 7, 8, 12, 13],
      },
      {
        title: 'You already asked the right question.',
        body: 'At 11:11 you asked what “miss us” actually meant. Alex answered seven minutes later with something quite specific: they missed having someone to tell the little things to. It was a description of what they lost, with no invitation attached.',
        refs: [9, 10, 11],
      },
    ],
    timeline: [
      {
        title: 'The easy way back in',
        body: 'A blue mug turns into a coffee joke. It gives both of you an ordinary reason to speak, and Alex meets your humor.',
        refs: [0, 1, 2],
      },
      {
        title: 'The sentence you screenshotted',
        body: 'Alex starts the late-night exchange. Your immediate question gives them a clean opening to name a reunion. They describe a missing routine.',
        refs: [9, 10, 11],
      },
      {
        title: 'The answer in daylight',
        body: 'The second coffee invitation draws a clearer boundary. By the next morning both people have named what they intend to do.',
        refs: [13, 15, 16, 17],
      },
    ],
    counter: {
      title: 'Yes, Alex reached out first.',
      body: 'The song and the late-night message were both theirs. If you felt wanted in those moments, the thread gives you a reason. What those texts can support is that Alex still thinks about you. Their later answers are the best evidence for what they plan to do about it.',
      refs: [3, 9, 11, 15],
    },
    change: {
      title: 'Alex would have to reopen the question.',
      body: 'A different reading would need a different message from Alex: an explicit change of mind, followed by a concrete suggestion to meet. Another song, inside joke, or warm reaction would fit the pattern you already have.',
      refs: [3, 7, 13, 15],
    },
    next: {
      title: 'Keep the space you asked for.',
      body: 'Your last message already does the work. You acknowledged the answer and named a need. Alex accepted it. There is no loose question here that needs one more beautifully composed paragraph tonight.',
      refs: [15, 16, 17],
    },
    studies: [
      {
        id: 'feelings',
        application:
          'Alex names a feeling explicitly. The coffee exchanges give you a separate way to examine whether either of you intends to act on it.',
        refs: [9, 11, 13],
      },
      {
        id: 'contact',
        application:
          'Jamie and Alex keep talking after the breakup. The final exchange lets us distinguish that contact from a decision to restart this particular relationship.',
        refs: [5, 15, 16],
      },
    ],
  },
}
