/** Short riddles for the daily challenge. Several answers are accepted where they make sense. */
export interface Riddle {
  question: string
  answers: string[]
  /** Shown after answering, to explain the trick. */
  why: string
}

export const RIDDLES: Riddle[] = [
  { question: 'The more of me you take, the more you leave behind. What am I?', answers: ['footsteps', 'steps', 'footprints'], why: 'Every step you take leaves another footprint behind you.' },
  { question: 'I have keys but open no locks. I have space but no room. You can enter, but not go inside. What am I?', answers: ['keyboard', 'computer keyboard'], why: 'A keyboard has keys, a space bar and an Enter key.' },
  { question: 'What has to be broken before you can use it?', answers: ['egg'], why: 'You crack an egg before cooking with it.' },
  { question: 'What gets wetter the more it dries?', answers: ['towel'], why: 'A towel soaks up water as it dries you.' },
  { question: 'I go up but never come down. What am I?', answers: ['age', 'your age'], why: 'Your age only ever increases.' },
  { question: 'What has a neck but no head?', answers: ['bottle'], why: 'A bottle has a narrow "neck" at the top.' },
  { question: 'What can you catch but not throw?', answers: ['cold', 'a cold'], why: 'You "catch" a cold, but you cannot throw one.' },
  { question: 'What has many teeth but cannot bite?', answers: ['comb', 'zip', 'zipper', 'saw'], why: 'A comb has a row of "teeth" for hair.' },
  { question: 'What runs but never walks, has a mouth but never talks?', answers: ['river'], why: 'Rivers "run", and the place they meet the sea is the mouth.' },
  { question: 'The more there is, the less you see. What is it?', answers: ['darkness', 'dark', 'fog'], why: 'More darkness means you can see less.' },
  { question: 'What has one eye but cannot see?', answers: ['needle', 'storm', 'hurricane'], why: 'A sewing needle has an "eye" for the thread.' },
  { question: 'What belongs to you, but other people use it more than you do?', answers: ['name', 'your name'], why: 'Other people say your name far more often than you do.' },
  { question: 'What has hands but cannot clap?', answers: ['clock', 'watch'], why: 'A clock has an hour hand and a minute hand.' },
  { question: 'What goes up when rain comes down?', answers: ['umbrella'], why: 'You put your umbrella up when it rains.' },
  { question: 'What is full of holes but still holds water?', answers: ['sponge'], why: 'A sponge is full of tiny holes that trap water.' },
  { question: 'What can travel around the world while staying in a corner?', answers: ['stamp', 'postage stamp'], why: 'A stamp sits in the corner of an envelope sent anywhere.' },
  { question: 'What has words but never speaks?', answers: ['book'], why: 'A book is full of words but makes no sound.' },
  { question: 'What can you hold in your left hand but not in your right hand?', answers: ['right hand', 'right elbow', 'your right elbow', 'right arm'], why: 'Your left hand can hold your right hand (or elbow), but your right hand cannot hold itself.' },
  { question: 'What comes once in a minute, twice in a moment, but never in a thousand years?', answers: ['m', 'letter m', 'the letter m'], why: 'The letter M appears once in "minute" and twice in "moment".' },
  { question: 'What has a head and a tail but no body?', answers: ['coin'], why: 'A coin has a "heads" side and a "tails" side.' },
  { question: 'What building has the most stories?', answers: ['library'], why: 'A library is full of stories (books), not floors.' },
  { question: 'What kind of band never plays music?', answers: ['rubber band', 'elastic band', 'hair band'], why: 'A rubber band is a "band" that makes no music.' },
  { question: 'What has legs but does not walk?', answers: ['table', 'chair', 'desk'], why: 'Tables and chairs stand on legs.' },
  { question: 'If you drop me I am sure to crack, but smile at me and I will smile back. What am I?', answers: ['mirror'], why: 'A mirror shows your smile back to you.' },
  { question: 'What is always in front of you but cannot be seen?', answers: ['future', 'the future'], why: 'The future is always ahead, but you cannot see it yet.' },
  { question: 'What can fill a room but takes up no space?', answers: ['light', 'sound', 'air', 'laughter'], why: 'Light fills a room without taking up any space.' },
  { question: 'What tastes better than it smells?', answers: ['tongue', 'your tongue'], why: 'Your tongue does the tasting, but it cannot smell.' },
  { question: 'Forward I am heavy, but backward I am not. What am I?', answers: ['ton'], why: '"Ton" written backwards is "not".' },
  { question: 'What gets bigger the more you take away from it?', answers: ['hole'], why: 'Digging away more earth makes the hole larger.' },
  { question: 'What can you break without touching it?', answers: ['promise', 'a promise', 'silence', 'record'], why: 'You can break a promise without touching anything.' },
  { question: 'What has a bottom at the top?', answers: ['leg', 'legs', 'your legs'], why: 'Your legs have your bottom at their top.' },
  { question: 'I have cities but no houses, forests but no trees, and water but no fish. What am I?', answers: ['map'], why: 'A map shows cities, forests and water, but only as drawings.' },
  { question: 'What is so fragile that saying its name breaks it?', answers: ['silence'], why: 'Saying "silence" breaks the silence.' },
  { question: 'What month of the year has 28 days?', answers: ['all', 'all of them', 'every month', 'all months'], why: 'Every month has at least 28 days.' },
  { question: 'What runs around a field but never moves?', answers: ['fence', 'hedge', 'wall'], why: 'A fence goes all the way around but stays still.' },
  { question: 'What invention lets you look right through a wall?', answers: ['window'], why: 'A window lets you see through the wall.' },
  { question: 'Which word is spelled wrong in every dictionary?', answers: ['wrong'], why: 'The word "wrong" is always spelled W-R-O-N-G.' },
  { question: 'What do you answer even though it never asks you a question?', answers: ['phone', 'telephone', 'doorbell', 'door'], why: 'You "answer" the phone when it rings.' },
  { question: 'What goes through cities and fields but never moves?', answers: ['road', 'street', 'path'], why: 'A road passes through places but stays where it is.' },
  { question: 'What starts with T, ends with T, and has T in it?', answers: ['teapot', 'tea pot'], why: 'A teapot starts and ends with T, and holds tea.' },
]
