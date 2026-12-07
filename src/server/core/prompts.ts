/**
 * Starter prompt bank. Each prompt ships with a few sample answers so a
 * brand-new day never shows an empty board, plus aliases that merge
 * common variants into one answer.
 *
 * Sample answers are weighted by SAMPLE_CURVE (most popular first) and
 * count as SAMPLE_PLAYERS players. The UI labels days that include them.
 */

export type PromptDef = {
  prompt: string;
  sample: string[];
  aliases?: Record<string, string>;
};

export const SAMPLE_CURVE = [10, 8, 6, 4, 3, 2, 2, 1];
export const SAMPLE_PLAYERS = 12; // sum(SAMPLE_CURVE) / 3

export const PROMPT_BANK: PromptDef[] = [
  {
    prompt: 'Name something you find in a fridge',
    sample: ['milk', 'eggs', 'butter', 'cheese', 'leftovers', 'ketchup', 'water', 'juice'],
    aliases: { egg: 'egg', catsup: 'ketchup', leftover: 'leftovers' },
  },
  {
    prompt: 'Name something people lose all the time',
    sample: ['keys', 'phone', 'remote', 'socks', 'wallet', 'glasses', 'charger', 'patience'],
    aliases: { 'car key': 'key', 'house key': 'key', cellphone: 'phone', mobile: 'phone', 'tv remote': 'remote', sock: 'sock', spectacle: 'glasses', glass: 'glasses' },
  },
  {
    prompt: "Name a reason you'd be late to work",
    sample: ['traffic', 'overslept', "alarm didn't go off", 'missed the bus', 'weather', 'kids', 'car trouble', 'coffee'],
    aliases: { oversleeping: 'overslept', alarm: "alarm didn't go off", bus: 'missed the bus', 'missed bus': 'missed the bus', rain: 'weather' },
  },
  {
    prompt: 'Something people do right after waking up',
    sample: ['check phone', 'pee', 'brush teeth', 'coffee', 'snooze', 'stretch', 'shower', 'drink water'],
    aliases: { phone: 'check phone', 'check my phone': 'check phone', bathroom: 'pee', toilet: 'pee', 'hit snooze': 'snooze' },
  },
  {
    prompt: "A food that's better the next day",
    sample: ['pizza', 'curry', 'lasagna', 'chili', 'biryani', 'pasta', 'fried rice', 'soup'],
    aliases: { 'cold pizza': 'pizza', lasagne: 'lasagna', stew: 'soup' },
  },
  {
    prompt: 'Name an app everyone has on their phone',
    sample: ['whatsapp', 'instagram', 'youtube', 'reddit', 'gmail', 'maps', 'spotify', 'tiktok'],
    aliases: { insta: 'instagram', ig: 'instagram', yt: 'youtube', 'google maps': 'map', 'whats app': 'whatsapp' },
  },
  {
    prompt: "Something you'd find in a junk drawer",
    sample: ['batteries', 'rubber bands', 'pens', 'tape', 'keys', 'takeout menus', 'scissors', 'charger'],
    aliases: { battery: 'battery', 'rubber band': 'rubber band', pen: 'pen', 'random key': 'key', menu: 'takeout menu' },
  },
  {
    prompt: 'A word you would use to describe Mondays',
    sample: ['tired', 'boring', 'long', 'sad', 'hectic', 'slow', 'ugh', 'busy'],
    aliases: { exhausting: 'tired', sleepy: 'tired', depressing: 'sad', awful: 'bad', terrible: 'bad' },
  },
  {
    prompt: 'A topping that belongs on pizza',
    sample: ['pepperoni', 'mushrooms', 'cheese', 'onions', 'olives', 'pineapple', 'jalapenos', 'paneer'],
    aliases: { mushroom: 'mushroom', onion: 'onion', olive: 'olive', jalapeno: 'jalapeno', 'extra cheese': 'cheese' },
  },
  {
    prompt: "Something you'd bring to a beach",
    sample: ['sunscreen', 'towel', 'umbrella', 'water', 'snacks', 'sunglasses', 'book', 'speaker'],
    aliases: { sunblock: 'sunscreen', 'beach towel': 'towel', shades: 'sunglasses', snack: 'snack' },
  },
  {
    prompt: 'Name a famous detective',
    sample: ['sherlock holmes', 'batman', 'hercule poirot', 'scooby doo', 'byomkesh bakshi', 'columbo', 'nancy drew', 'pikachu'],
    aliases: { sherlock: 'sherlock holmes', holmes: 'sherlock holmes', poirot: 'hercule poirot', scooby: 'scooby doo', byomkesh: 'byomkesh bakshi', 'detective pikachu': 'pikachu' },
  },
  {
    prompt: "A sound that's instantly annoying",
    sample: ['alarm', 'chewing', 'nails on chalkboard', 'mosquito', 'drilling', 'baby crying', 'snoring', 'car horn'],
    aliases: { 'alarm clock': 'alarm', 'loud chewing': 'chewing', chalkboard: 'nails on chalkboard', horn: 'car horn', honking: 'car horn' },
  },
  {
    prompt: 'Something people pretend to understand',
    sample: ['crypto', 'taxes', 'wine', 'art', 'politics', 'the stock market', 'terms and conditions', 'ai'],
    aliases: { bitcoin: 'crypto', 'stock market': 'the stock market', stocks: 'the stock market', 'modern art': 'art', 'terms of service': 'terms and conditions' },
  },
  {
    prompt: "Something you'd grab in a fire (no people or pets)",
    sample: ['phone', 'wallet', 'laptop', 'passport', 'photos', 'keys', 'documents', 'jewelry'],
    aliases: { photo: 'photo', 'family photos': 'photo', papers: 'document', jewellery: 'jewelry' },
  },
  {
    prompt: 'Name a subreddit everyone knows',
    sample: ['askreddit', 'funny', 'aww', 'pics', 'gaming', 'todayilearned', 'worldnews', 'memes'],
    aliases: { 'r askreddit': 'askreddit', til: 'todayilearned', 'r funny': 'funny', 'r aww': 'aww' },
  },
];
