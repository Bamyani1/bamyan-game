import { K, MATE, N, TAKEN } from '../../words';
import type { Row } from '../../pieces/told';
/** Every spoken line of this night. The numbers are those of the script (scene.line) and of the files with the voices; what is said in Dari stands in the script and in the recordings. */
export type Role =
  | 'me'
  | 'kaka'
  | 'mate'
  | 'light'
  | 'carter'
  | 'radio'
  | 'one'
  | 'two'
  | 'three'
  | 'four'
  | 'near'
  | 'boss'
  | 'jawad'
  | 'order'
  | 'first'
  | 'second'
  | 'caller';
/** As they stand on the screen. Nobody reads Jawad's name before Arman says it. */
export const NAME: Record<Role, string> = {
  me: N,
  kaka: K,
  mate: MATE.name,
  light: 'Guard',
  carter: 'Man with the cart',
  radio: 'Radio',
  one: 'First guard',
  two: 'Second guard',
  three: 'First guard',
  four: 'Second guard',
  near: 'Guard',
  boss: 'Man on the telephone',
  jawad: 'Jawad (phone)',
  order: "Guard's radio",
  first: 'First guard',
  second: 'Second guard',
  caller: 'Man on the telephone',
};
const F = TAKEN.name,
  S = MATE.name;
export const SCRIPT = {
  /* 1. The tea house */
  '1.1': ['kaka', "Eleven nights this same man has been babbling. I'm completely dizzy. He's eaten my head!", 'talk', 'complain'],
  '1.2': ['mate', 'Then switch it off, Kaka.', 'talk'],
  '1.3': [
    'kaka',
    `No, my boy, leave it on, so nobody hears us talking. Last night they took my neighbour away. He'd hidden ${F}'s friends in his house.`,
    'low',
    'grief',
    0.6,
  ],
  '1.4': ['mate', `${F}'s been in their hands for eleven nights. I can't sit still any more, Arman!`, 'talk', 'grief'],
  '1.5': [
    'kaka',
    `Listen. Yesterday a soldier was drinking tea here. He said they've locked up an engineer in the police post, at the end of the bazaar. It must be ${F}!`,
    'low',
  ],
  '1.6': ['me', 'Then we go tonight and get him out of there.', 'low', 'cold_anger', 0.4],
  '1.7': [
    'kaka',
    "With what? With my teapot? They took my rifle too, and put a piece of paper in my hand. They say it's a receipt!",
    'talk',
    'cold_anger',
    0.7,
  ],
  '1.8': ['mate', "Everybody's weapons are in that same post, Kaka. Yours is there too, and bullets.", 'talk'],
  '1.9': ['me', `Then we'll bring back ${F} and your rifle too. I promised, Kaka.`, 'low', 'moved', 0.6],
  '1.10': [
    'mate',
    "Look. These three glasses are the soldiers' three big lights. This teapot is the post. I'll get up on a roof and show you the way from there.",
    'low',
  ],
  '1.11': ['me', 'What if they see me?', 'low', 'ask'],
  '1.12': ['mate', 'Then run, genius! What else!', 'talk', 'long_smile'],
  '1.13': ['kaka', `Quiet! A soldier. Hide ${F}'s eyeglasses, quick!`, 'whisper', 'afraid'],
  '1.14': ['mate', `We nearly got caught! If he'd seen ${F}'s eyeglasses...`, 'low', 'afraid', 0.6],
  '1.15': ['kaka', "He didn't pay again! He comes every night, and every night he forgets!", 'talk', 'complain'],
  '1.16': ['me', `Come on, ${S}, let's go before it's too late.`, 'low'],
  '1.17': ['kaka', "Be careful, my boys. Come back safe, both of you. I'll have the tea ready.", 'low', 'moved'],
  /* 2. The silent house and the man with the cart */
  '2.1': ['me', `Look, ${S}, this is Kaka Rahim's neighbour's house. They broke his door down!`, 'low', 'afraid', 0.7],
  '2.2': ['mate', `${F}'s friends were hiding in this house. The soldiers took them all.`, 'low', 'grief'],
  '2.3': ['me', 'They have no conscience! They take a man away just because he helped?', 'low', 'cold_anger'],
  '2.4': [
    'mate',
    `Listen, Arman. The soldiers have a list at the post, they write every prisoner's name on it. If you don't find ${F}, look for his name on the list.`,
    'low',
  ],
  '2.5': ['light', 'You with the cart! Stop! Where are you going at this time of night?', 'shout'],
  '2.6': ['carter', "To the village, sir, to my brother's house! There's only potatoes in the cart! Don't shoot!", 'shout', 'afraid'],
  '2.7': ['light', "Nobody's allowed to leave the town! Go back home, quick!", 'shout'],
  '2.8': [
    'mate',
    "Did you see that, Arman? When the soldiers' big light falls on somebody, they shoot. Quick, hide behind the cart!",
    'whisper',
    'afraid',
    0.7,
  ],
  /* 3. Sohrab goes up on the roof */
  '3.1': ['mate', "I'm going up on this roof, I can see the soldiers from there. When I put my hand up, stop. When I wave, go. Got it?", 'low'],
  '3.2': ['me', "Got it. Mind you don't fall off the roof!", 'low', 'long_smile', 0.4],
  '3.3': ['mate', "Don't worry about me. You watch out for the soldiers' light!", 'low'],
  /* 4. The dark road */
  '4.1': ['radio', 'Dear people of Bamyan! The town is calm. The soldiers are your friends. Sleep well.', 'radio'],
  '4.2': ['radio', 'Attention. After ten at night nobody is allowed to leave the house.', 'radio'],
  '4.3': ['radio', 'Attention. Whoever has a rifle or bullets must bring them to the police post. We will give him a receipt.', 'radio'],
  '4.4': ['radio', "Attention. Listening to music is forbidden. If you hear music from your neighbour's house, report it to us.", 'radio'],
  '4.5': ['one', "That radio's made me deaf! It talks so loud, I can't even hear my own feet.", 'talk', 'complain'],
  '4.6': ['two', 'So if somebody comes up behind you, how will you know?', 'talk'],
  '4.7': ['one', "You're standing behind me! You make sure nobody comes!", 'talk', 'cold_anger', 0.7],
  '4.8': ['two', 'Me? I thought you were watching!', 'talk', 'ask'],
  '4.9': ['three', `That ${F}, the engineer, had a nerve! I wrote his name on the list, and he told me I'd written it wrong!`, 'talk', 'complain'],
  '4.10': ['four', 'And had you really written it wrong?', 'talk', 'ask'],
  '4.11': ['three', 'Yes... but only one letter was wrong!', 'talk', 'ashamed', 0.6],
  '4.12': ['four', 'Did you go to school or did you herd cows, you fool?', 'talk', 'long_smile'],
  '4.13': ['three', "Then you do the writing from tomorrow, genius! I'm ringing the commander at ten, I'll tell him so!", 'talk', 'cold_anger', 0.7],
  '4.x': ['near', "There! Somebody's in the road! Get him!", 'shout', 'shout'],
  '4.y': ['near', "Where's that boy gone? He was here a moment ago! Search for him properly!", 'shout'],
  /* 5. The desk in the police post */
  '5.1': ['me', "Isn't that Kaka Rahim's rifle?! Thank goodness, it isn't broken.", 'whisper', 'finally', 0.7],
  '5.2': ['me', `${F}! ${F}, are you here? ... No, there's nobody. Where's the list of the prisoners?`, 'whisper', 'ask'],
  '5.3': ['me', `Here's ${F}'s name! "${F}, telephone engineer. Refuses to work for us. Taken north today at six o'clock."`, 'low', 'recognise', 0.6],
  '5.4': ['me', `All of ${F}'s friends are written down here too. I think they took them all away together with ${F}!`, 'low', 'grief', 0.7],
  '5.5': ['me', `Six o'clock? But it's past ten now! We're four hours too late. Oh, damn it! What do I tell ${S} now?`, 'low', 'cold_anger', 0.8],
  '5.6': ['me', "This is the soldiers' list. They've crossed my name out here too, with this blue pen!", 'low', 'recognise'],
  /* 6. The telephone */
  '6.1': ['boss', "Hello! You idiots!! It's past ten, why hasn't anybody reported yet? Are you asleep, you fools?", 'phone'],
  '6.2': ['me', 'Jawad!', 'low', 'recognise'],
  '6.3': ['jawad', '(laughs) Arman? What are you doing in my post?', 'phone'],
  '6.4': ['me', `I'll find you, whatever it costs! Where have you taken ${F}, you shameless traitor?`, 'low', 'cold_anger'],
  '6.5': [
    'jawad',
    `How many times have I told you to go home and not look for ${F}! This is none of your business! If I hadn't crossed out your name, they'd have taken you too. Your name was on the list as well, but I saved you. I don't know why you came back again, you fool!`,
    'phone',
  ],
  '6.6': ['me', `I said, where's ${F}, Jawad!`, 'low', 'cold_anger'],
  '6.7': [
    'jawad',
    `${F} isn't with me any more. A special order came from Commander Zamir, they took him north. Don't go after him, they'll catch you too. These people are very dangerous.`,
    'phone',
  ],
  '6.8': ['me', `I won't stop until I find ${F}!`, 'low', 'cold_anger', 0.8],
  '6.9': [
    'jawad',
    "Do you always have to be so stubborn and pig-headed!!! Get out of the post, quick! There's a gun truck on its way to you. This time I can't save you.",
    'phone',
  ],
  '6.x': ['order', "Everybody to the police post! Somebody's taking the rifles! And send the gun truck!", 'radio'],
  /* 7. The fight at the post */
  '7.1': [
    'me',
    "The soldiers are coming from every side! If I go towards the road, I'll take a bullet for sure. I've got to stay here and fight!",
    'low',
    'afraid',
    0.7,
  ],
  '7.2': ['first', "That traitor boy's inside the post! Go round both sides!", 'shout', 'shout'],
  '7.3': ['second', 'How many of them are in the post?', 'shout', 'afraid'],
  '7.4': ['first', "There's only one!", 'shout'],
  '7.5': ['second', "Heaven help us!! Because of one man? One man's giving all of us this much trouble?", 'shout', 'complain'],
  '7.6': ['first', "Stop talking and keep your head down! The gun truck's nearly here!", 'shout', 'cold_anger'],
  '7.7': ['me', "There's one soldier left. Where are you hiding, damn you?", 'whisper', 'cold_anger', 0.6],
  '7.8': ['me', "The damned gun truck's here! I've got to hide, as fast as I can!", 'talk', 'afraid'],
  '7.9': ['me', "Damn it, I've finished it off!", 'talk', 'finally'],
  /* 8. Two things in one pocket */
  '8.1': ['mate', `Arman! You're not hurt, are you? Where's ${F}? Did you find him? Do you know where they took him?`, 'talk', 'afraid'],
  '8.2': ['me', `I'm all right. ${S}, listen, ${F}...`, 'low', 'ashamed'],
  '8.3': ['kaka', "Wait, the telephone's ringing! Let me talk to them.", 'low'],
  '8.4': ['caller', "Hello, Bamyan post? We were told there was shooting over there. What's going on?", 'phone'],
  '8.5': ['kaka', "All's well, sir! A wolf came by and we shot at it.", 'talk'],
  '8.6': ['caller', 'You did all that shooting at one wolf, you idiots?', 'phone'],
  '8.7': ['kaka', 'It was a very big wolf, sir! A grey wolf!', 'talk', 'long_smile', 0.7],
  '8.8': ['mate', 'Kaka! You sound exactly like a soldier!', 'talk', 'long_smile'],
  '8.9': ['kaka', 'I was a soldier once too.', 'low', 'closed'],
  '8.10': ['me', 'Grey Wolf... I really like that!', 'low', 'long_smile'],
  '8.11': ['kaka', `But where's your own wolf, my boy? Any news of Gorgak?`, 'low', 'moved', 0.7],
  '8.12': ['me', "I haven't found him yet, Kaka. I heard him once that night, he must be alive. I'll find him.", 'low', 'moved'],
  '8.13': ['mate', "Arman, you still haven't answered me. Where did they take my brother?", 'low', 'cold_anger', 0.6],
  '8.14': ['me', `${F} was here, ${S}. At six o'clock the soldiers took him and all his friends north. We came four hours too late.`, 'low', 'ashamed'],
  '8.15': ['mate', `Look, Kaka, this is ${F}'s handwriting! The soldiers wrote his name wrong, and he corrected it himself!`, 'talk', 'finally'],
  '8.16': ['kaka', `That's what ${F}'s like! He can't bear a mistake!`, 'talk', 'moved'],
  '8.17': ['mate', "So my brother's alive! Wherever they've taken him, I'm going to go and find him.", 'talk', 'moved'],
  '8.18': ['mate', "And what's this other list? Your name's on it too, Arman. Who crossed it out?", 'talk', 'ask'],
  '8.19': ['me', "I don't know. The list was lying here on the desk.", 'low', 'closed'],
  '8.20': ['mate', "You don't know? ... All right, never mind.", 'low', 'closed'],
  '8.21': ['me', "Here's your rifle, Kaka! I promised I'd bring it back.", 'talk', 'long_smile', 0.6],
  '8.22': ['kaka', "Bless you, my boy! ... Hey! Who scratched my father's rifle?", 'talk', 'moved'],
  '8.23': ['me', 'Not me, Kaka, I swear! The soldiers scratched it!', 'talk', 'afraid', 0.6],
  '8.24': ['mate', "Boys, this crate's full of bullets! Quick, let's get going, more soldiers will be here soon!", 'low'],
  /* 9. The way home */
  '9.1': ['mate', `Arman, that night when they took ${F}, did you really not see anybody's face?`, 'low'],
  '9.2': ['me', `No, ${S}. I told you, it was dark. You couldn't see a thing.`, 'low', 'closed'],
  '9.3': ['mate', "All right... I'm going. You come too.", 'low', 'closed'],
} satisfies Record<string, Row<Role>>;
export type No = keyof typeof SCRIPT;
