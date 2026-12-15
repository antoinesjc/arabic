/*
  Categories for the Words page (and the new-word order in flashcards).
  Loaded after every word file: defines the list of categories and moves words into the finer ones.
  Word data stays where it is; only `theme` is reassigned here, by word id.
*/
(function () {
  'use strict';
  var THEMES = [
    { id: 'greetings', label: 'Greetings & everyday phrases' },
    { id: 'questions', label: 'Question words' },
    { id: 'little', label: 'Pronouns & little words' },
    { id: 'people', label: 'People & jobs' },
    { id: 'study', label: 'Work & studies' },
    { id: 'family', label: 'Family' },
    { id: 'food', label: 'Food & drink' },
    { id: 'places', label: 'Places in town' },
    { id: 'travel', label: 'Travel' },
    { id: 'things', label: 'Things & daily life' },
    { id: 'money', label: 'Money & shopping' },
    { id: 'leisure', label: 'Free time' },
    { id: 'time', label: 'Days & time' },
    { id: 'nature', label: 'Nature, weather & seasons' },
    { id: 'colours', label: 'Colours' },
    { id: 'adjectives', label: 'Describing words' },
    { id: 'verbs', label: 'Common verbs' },
    { id: 'numbers', label: 'Numbers' },
    { id: 'world', label: 'Countries & languages of the world' },
    { id: 'countries', label: 'Arabic-speaking countries' },
    { id: 'cognates', label: 'Words you already know' }
  ];
  var MOVE = {
    family: ['ab', 'umm', 'akh', 'ukht', 'bint', 'sw-ibn', 'sw-zawj', 'sw-zawja', 'lw-jadd', 'st-aila'],
    food: ['maa', 'taam', 'khubz', 'qahwa', 'shay', 'sw-halib', 'sw-dajaj', 'sw-lahm', 'sw-samak', 'sw-fatur', 'sw-ghadaa', 'sw-ashaa', 'lw-ladhidh', 'sw-jaai'],
    nature: ['sw-sayf', 'sw-shitaa', 'sw-rabi', 'sw-kharif', 'harr', 'barid'],
    travel: ['lw-taira', 'sw-tadhkira', 'sw-jawaz', 'sw-haqiba', 'sw-rihla', 'sw-matar', 'sw-funduq', 'safara', 'lw-mahatta', 'lw-mitru'],
    money: ['mal', 'lw-hisab', 'lw-dirham', 'lw-dinar', 'sw-ghali', 'sw-rakhis', 'lw-bikam', 'ishtara', 'suq', 'lw-dukkan'],
    study: ['talib', 'lw-ustadh', 'lw-jamia', 'madrasa', 'maktab', 'amal', 'lw-sharika', 'st-muwazzaf', 'lugha'],
    leisure: ['sw-riyada', 'sw-musiqa', 'sw-qiraa', 'sw-film', 'sw-sinima'],
    colours: ['sw-lawn', 'sw-abyad', 'sw-aswad', 'sw-ahmar', 'sw-akhdar', 'sw-azraq'],
    questions: ['lw-kayfa', 'lw-ma', 'lw-ayna', 'lw-mata', 'lw-hal', 'lw-kam', 'lw-limadha', 'lw-madha', 'sw-kamsaa']
  };
  var byId = {};
  window.WORDS.forEach(function (w) { byId[w.id] = w; });
  Object.keys(MOVE).forEach(function (t) { MOVE[t].forEach(function (id) { if (byId[id]) byId[id].theme = t; }); });
  window.THEMES.length = 0;
  THEMES.forEach(function (t) { window.THEMES.push(t); });
})();
