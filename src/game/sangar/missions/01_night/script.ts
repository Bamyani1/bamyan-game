import type { VoiceWay } from '../../../../core/types';
import type { Mood } from '../../../../actors/moods';
import { B, K, MATE, N, TAKEN, type Line } from '../../words';
import { WOLF } from './words';
/** Every spoken line of this night. The numbers are those of the script (scene.line) and of the files with the voices; what is said in Dari stands in the script and in the recordings. */
export interface Say {
  who: string;
  text: string;
  /** how it is heard: voices.ts */ way: VoiceWay;
  /** what his face shows while he says it, and how strongly: act.ts */ mood?: Mood;
  power?: number;
  /** what his arms do meanwhile, when nothing else moves them */ arms?: string;
}
/** Nobody reads his name before Arman says it. */
export const SOMEONE = 'A man at the door';
const G = WOLF.name,
  S = MATE.name,
  F = TAKEN.name,
  PHONE = `${S} (phone)`,
  SOLDIER = 'Soldier',
  DRIVER = 'Driver',
  ONE = 'First guard',
  TWO = 'Second guard',
  READS = 'First soldier',
  LISTS = 'Second soldier';
const say = (who: string, text: string, way: VoiceWay = 'talk', mood?: Mood, power?: number, arms?: string): Say => ({ who, text, way, mood, power, arms });
export const SCRIPT = {
  /* 1. Arman's yard */
  '1.1': say(N, `Slowly, ${G}. Nobody is going to take your bread.`, 'low'),
  '1.2': say('Radio', 'From tonight this country has one law and one voice. Do not leave your houses.', 'radio'),
  /* 2. The call, while he runs */
  '2.1': say(PHONE, 'Hello? Arman!', 'phone'),
  '2.2': say(N, `${S}! What's wrong? Why are you whispering?`, 'talk', 'ask'),
  '2.3': say(PHONE, `Soldiers came to our house, in trucks. They're looking for ${F}!`, 'phone'),
  '2.4': say(N, 'Where are you?', 'talk', 'afraid', 0.5),
  '2.5': say(PHONE, `${F} locked me in the storeroom. He said: not a sound. Then he went out to them himself.`, 'phone'),
  '2.6': say(N, "Be careful, don't come out. I'm on my way, I'm coming!", 'talk', 'afraid', 0.6),
  '2.7': say('Neighbour', "Hey, boy, where are you going? It's full of soldiers down there!", 'shout', 'afraid'),
  /* 3. The trucks */
  '3.1': say(N, `Sit, ${G}. Not a sound.`, 'whisper', 'afraid', 0.6),
  '3.2': say(SOLDIER, 'Stop the truck! I saw somebody behind that wall.', 'shout', 'cold_anger'),
  '3.3': say(DRIVER, 'Who was it?', 'talk'),
  '3.4': say(SOLDIER, "I don't know, it's dark. Wait, let me look.", 'talk', 'cold_anger', 0.6),
  '3.5': say(DRIVER, 'What is it? Did you find somebody, you fool?', 'talk'),
  '3.6': say(SOLDIER, "No. There's nobody.", 'talk', 'complain'),
  '3.7': say(DRIVER, "Then get back on, quick! The commander is waiting for us at the engineer's house.", 'talk'),
  '3.8': say('A man in the truck', 'Hey, people! Where are you taking us?', 'door'),
  '3.9': say(N, `They've taken our own people... Come, ${G}, quick.`, 'low', 'grief'),
  '3.x': say(SOLDIER, "There! Somebody's behind the wall! Get him!", 'shout', 'shout'),
  /* 4. The river */
  '4.6': say(ONE, 'What was that? Turn the light over there!', 'shout', 'afraid'),
  '4.7': say(TWO, "It's a wolf! Shoot it!", 'shout', 'shout'),
  '4.8': say(N, `${G}...!`, 'shout', 'afraid'),
  /* the first half of the old 4.9 */ '4.9a': say(N, "You're back? Thank God you're all right. For a moment I was afraid something had happened...", 'low', 'finally', 1.7),
  '4.x': say(ONE, "There! Somebody's in the water! Shoot him!", 'shout', 'shout'),
  /* 5. Kaka Rahim */
  '5.1': say('Shopkeeper', 'Have you no shame? My shop is burning and you carry off the carpet? Leave the carpet, bring water!', 'shout', 'shout'),
  '5.2': say(K, "Arman! Arman, my boy, over here! I'm stuck under the beam!", 'shout', 'pain'),
  '5.3': say(N, `${K}! Don't move. Hold on, I'll help you.`, 'shout', 'afraid', 0.8),
  '5.4': say(K, "Ah, ah, my back! Wait a minute. Don't pull me. Lift the beam off me!", 'talk', 'pain'),
  '5.9': say(K, "This rifle was left to me by my grandfather. Since his day it has had three bullets, that's all. Don't waste them.", 'low', 'moved', 0.7),
  /* 6. The riflemen and the list */
  '6.1': say(READS, 'Whose shop is next? Look what name is on the list.', 'talk', undefined, 1, 'talk_a'),
  '6.2': say(LISTS, "Wait. What animal wrote this? I can't read it... Aziz Noori, Khalil Sadiqi, then Farhat.", 'talk', 'complain'),
  '6.3': say(
    READS,
    "I heard they've found the engineer. They've taken his house, just up ahead. Why are we still wandering around here?",
    'talk',
    'complain',
    0.8,
    'talk_b',
  ),
  '6.4': say(LISTS, 'The list is very long, genius. We have to find all of them by morning.', 'talk', 'cold_anger', 0.7),
  '6.5': say(READS, "These people are no use to anyone. We're wasting our time.", 'talk', 'complain', 0.7),
  '6.6': say(LISTS, "Don't talk so much, or I'll write your name on it too.", 'talk', 'cold_anger', 0.8, 'point'),
  '6.7': say(N, `${G}, be careful. They all have rifles. Stay close to me and don't make a sound.`, 'whisper', 'afraid', 0.5),
  '6.8': say(SOLDIER, "Don't hit me, brother, don't! I'm from Bamyan too. They brought me here by force.", 'whisper', 'afraid'),
  '6.9': say(N, "Then be quiet, and don't move.", 'whisper', 'cold_anger', 0.7),
  /* 7. In front of the house */
  '7.1': say(`${F}, inside`, 'Slowly, careful. Mind your foot, the step is broken.', 'door'),
  '7.2': say(ONE, 'Strange man, this engineer. We set fire to his house, and he worries about our feet. Bravo!', 'talk', 'ask', 0.7, 'talk_a'),
  '7.3': say(TWO, 'Stop talking, and take your finger off the trigger. The commander said not one hair of his may be harmed.', 'talk', 'cold_anger', 0.8),
  '7.4': say(ONE, 'And if somebody comes, what do we do?', 'talk', 'ask'),
  '7.5': say(TWO, "Take him alive. Don't shoot.", 'talk', 'cold_anger'),
  '7.6': say(ONE, "What's that knocking?", 'talk', 'ask'),
  '7.7': say(TWO, "The engineer says it's the water pipe. Sounds a bit suspicious to me.", 'talk', 'complain'),
  '7.8': say(ONE, 'What kind of pipe swears like that?', 'talk', 'ask'),
  '7.9': say(N, `I think ${S} is still in the storeroom. ${G}, first we have to put out that lamp.`, 'whisper', 'afraid', 0.4),
  '7.10': say(ONE, "What happened to your lamp? Who's there?", 'shout', 'afraid'),
  '7.11': say(TWO, "I can't even see my own hand. You go and look.", 'talk', 'afraid', 0.7),
  '7.12': say(ONE, 'Why me? Go yourself.', 'talk', 'complain'),
  '7.x': say(ONE, 'There! There he is! Take him alive, now! We have to take him alive!', 'shout', 'shout'),
  /* 8. The door and Jawad */
  '8.1': say(N, `${F}! ${F}!!! Let him go!`, 'shout', 'shout'),
  '8.2': say(F, 'Arman? What are you doing here? Go, run! Ruuun!', 'shout', 'afraid'),
  '8.3': say(SOMEONE, "Wait, that's enough! Don't hit him. This boy is one of ours.", 'talk'),
  '8.4': say(N, "Jawad...? You? You're with them? I can't believe it.", 'low', 'recognise'),
  '8.5': say(B, "Go home, Arman. I didn't see you tonight, and you didn't see me. Tell yourself you saw nothing.", 'low'),
  '8.8': say(F, `Arman! I leave ${S} in your hands. From tonight on you are his brother!`, 'shout', 'grief'),
  '8.9': say(SOLDIER, 'Stop talking! Get in!', 'shout', 'cold_anger'),
  '8.10': say(N, `${G}, don't go! No! Come back! ${G}! ${G}!`, 'shout', 'grief'),
  /* 9. The key and Sohrab */
  '9.1': say(S, `${F}! ${F}! Open the door! What happened? Please!`, 'door'),
  '9.4': say(S, `These are ${F}'s glasses... Where is my brother? Who took him? Who are they? What did they have against my brother?`, 'talk', 'grief'),
  '9.5': say(N, `They took him, ${S}. I wasn't strong enough. Forgive me.`, 'low', 'ashamed'),
  /* the second half of the old 9.7 */ '9.7b': say(N, "I promise. We'll find your brother.", 'talk', 'moved'),
  '9.8': say(S, 'Who were they? Do you know them? Did you see their faces?', 'talk', 'cold_anger', 0.8),
  '9.9': say(N, "No. I couldn't see properly... It was dark.", 'low', 'closed'),
} satisfies Record<string, Say>;
export type No = keyof typeof SCRIPT;
/** As the screen takes it. How long it stands there its voice says. */
export const line = (k: No): Line => [SCRIPT[k].who, SCRIPT[k].text, '', 0];
/** Nobody says these any more: what they told is read in written.ts or left out. Their recordings are kept. */
export const RESTING = {
  '1.3': say('Neighbour', 'Arman! Did you hear? The Dark Army is coming here tonight!', 'shout', 'afraid'),
  '1.4': say(N, 'To Bamyan? What do they want from us?', 'talk', 'ask'),
  '1.5': say('Neighbour', 'They take people who know something. Teachers, doctors, engineers.', 'talk', 'afraid'),
  '1.6': say(N, `Engineers? ${F}!`, 'talk', 'recognise'),
  '1.7': say(N, `They're here! Come, ${G}!`, 'shout', 'afraid'),
  '2.8': say(N, `Uncle, ${S} and his brother are still down there!`, 'shout', 'afraid', 0.7),
  '2.9': say('Neighbour', 'Then go, my boy. God keep you!', 'shout', 'moved'),
  '4.1': say(ONE, 'My boot is soaked, full of water. My foot has been frozen since nightfall.', 'talk', 'complain', 1, 'talk_a'),
  '4.2': say(TWO, 'Soaked? What were you doing in the water, you fool? The bridge is right in front of you!', 'talk', 'cold_anger', 0.7, 'talk_b'),
  '4.3': say(ONE, 'The commander sent me. He said, look under the bridge too.', 'talk', 'complain', 0.8),
  '4.4': say(TWO, 'Then stop talking and keep your light on the water, so nobody gets across, genius.', 'talk', 'cold_anger', 0.8, 'point'),
  '4.5': say(
    N,
    `${G}, if I go into the water they'll see me for sure. You go over there and make some noise. Then run away, quick, understood? And come back quick, understood? Good boy!`,
    'whisper',
  ),
  '4.9': say(
    N,
    "You're back? Thank God you're all right. For a moment I was afraid something had happened... Stop it, stop it, you've soaked me! Easy, easy.",
    'low',
    'finally',
    1.7,
  ),
  '5.5': say(N, "Are you all right, Kaka? Come, let's go somewhere safe.", 'talk', 'ask', 0.8),
  '5.6': say(
    K,
    `Leave me. I have two legs, I can go by myself. You run to ${S}'s, quick! The soldiers just went to their house.`,
    'talk',
    'complain',
    0.8,
    'talk_b',
  ),
  '5.7': say(
    N,
    `I know, ${S} called me. But my hands are empty, Kaka. There are many soldiers. I have to find a weapon or something first.`,
    'talk',
    'afraid',
    0.5,
  ),
  '5.8': say(K, 'Wait a minute.', 'talk'),
  '5.10': say(N, 'Where is the fourth bullet? Who did you shoot?', 'low', 'ask'),
  '5.11': say(K, "It's a long story, and there's no time now. Take it and go!", 'low', 'closed'),
  '5.12': say(N, "Don't worry, Kaka. I'll bring it back, I promise.", 'talk'),
  '5.13': say(K, 'Never mind the rifle, my boy. Please be careful, and come back in one piece yourself.', 'talk', 'moved'),
  '6.10': say(N, 'Baker, tailor, teacher... These are all our own people. What do they want from them?', 'low', 'grief', 0.6),
  '6.11': say(N, 'Wait a minute... This last one is my name!', 'low', 'recognise'),
  '6.12': say(N, "It looks like somebody crossed it out and didn't want them to take me. Who did that?", 'low', 'ask'),
  '8.6': say(N, `We grew up together, Jawad! What did ${F} ever do to you? How can you betray your own people like this?!`, 'shout', 'shout'),
  '8.7': say(B, "The world is a strange place. One day he had work for me, and today I have work for him. Don't worry.", 'low', 'long_smile'),
  '9.2': say(N, `${S}, it's me. Arman.`, 'low', 'ashamed'),
  '9.3': say(S, `Arman? Where's ${F}? Is he all right? Did you see him? Why don't you say anything?`, 'door'),
  '9.6': say(S, "Without these glasses he can't see a thing.", 'low', 'grief'),
  '9.7': say(N, "Then we'll take them to him. I promise. We'll find your brother.", 'talk', 'moved'),
  '9.10': say(N, `${G}! Thank God, ${G}. He must be alive.`, 'talk', 'finally'),
  '9.11': say(S, 'How many bullets do you have? Is that rifle any good? Where did you get it?', 'talk', 'cold_anger', 0.6),
  '9.12': say(N, "It's Kaka Rahim's. There isn't one bullet left.", 'low'),
  '9.13': say(S, "It doesn't matter. We have to find bullets and weapons, as soon as we can!", 'talk', 'cold_anger'),
} satisfies Record<string, Say>;
