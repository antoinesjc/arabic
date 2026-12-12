/*
  Stories: short texts in Modern Standard Arabic, read sentence by sentence with audio, a word-by-word breakdown
  and comprehension questions along the way (Lessons → Stories).
  Story: { id, title, title_ar, level, blurb,
           sentences: [{ ar, tr, en, p: [[arabic, transliteration, meaning, note]] }],
           questions: [{ after: sentence index, prompt, arabic_context, options, correct_index, explanation }],
           vocabulary: [{ arabic, transliteration, meaning, part_of_speech }] }   ← joins Words + flashcards when finished
  Words a story needs that weren't in the database are defined below with `story: <id>`.
*/
(function () {
  'use strict';

  var NEW = [
    { id: 'st-mundhu', story: 'st1', theme: 'little', ar: 'مُنْذُ', tr: 'mundhu', en: 'since; for (a time)', pos: 'preposition',
      forms: [['since when?', 'مُنْذُ مَتَى؟', 'mundhu matā?']], root: '—',
      s: { ar: 'أَدْرُسُ الْعَرَبِيَّةَ مُنْذُ شَهْرٍ.', tr: 'adrusu l-ʿarabiyyata mundhu shahrin.', en: 'I’ve been studying Arabic for a month.' },
      p: [['أَدْرُسُ', 'adrusu', 'I study', 'present tense: still going on'], ['الْعَرَبِيَّةَ', 'l-ʿarabiyyata', 'Arabic', ''], ['مُنْذُ', 'mundhu', 'for, since', 'with the present: “have been … for”'], ['شَهْرٍ', 'shahrin', 'a month', 'ends in ـٍ after مُنْذُ']] },
    { id: 'st-muwazzaf', story: 'st1', theme: 'people', ar: 'مُوَظَّف', tr: 'muwaẓẓaf', en: 'employee', pos: 'noun · masculine',
      forms: [['feminine', 'مُوَظَّفَة', 'muwaẓẓafa'], ['plural', 'مُوَظَّفُون', 'muwaẓẓafūn']], root: 'و ظ ف',
      s: { ar: 'هُوَ مُوَظَّفٌ فِي شَرِكَةٍ كَبِيرَةٍ.', tr: 'huwa muwaẓẓafun fī sharikatin kabīratin.', en: 'He’s an employee at a big company.' },
      p: [['هُوَ', 'huwa', 'he (is)', ''], ['مُوَظَّفٌ', 'muwaẓẓafun', 'an employee', 'from وَظِيفَة “job, position”'], ['فِي شَرِكَةٍ', 'fī sharikatin', 'in a company', ''], ['كَبِيرَةٍ', 'kabīratin', 'big', 'feminine, like شَرِكَة']] },
    { id: 'st-aila', story: 'st1', theme: 'people', ar: 'عَائِلَة', tr: 'ʿāʾila', en: 'family', pos: 'noun · feminine',
      forms: [['plural', 'عَائِلَات', 'ʿāʾilāt'], ['also', 'أُسْرَة', 'usra']], root: 'ع و ل',
      s: { ar: 'عَائِلَتِي فِي بَلْجِيكَا.', tr: 'ʿāʾilatī fī Baljīkā.', en: 'My family is in Belgium.' },
      p: [['عَائِلَتِي', 'ʿāʾilatī', 'my family', 'ة becomes ت before ـِي “my”'], ['فِي', 'fī', 'in', ''], ['بَلْجِيكَا', 'Baljīkā', 'Belgium', '']] },
    { id: 'st-jiddan', story: 'st1', theme: 'little', ar: 'جِدًّا', tr: 'jiddan', en: 'very', pos: 'adverb',
      forms: [], root: 'ج د د',
      s: { ar: 'الْقَهْوَةُ لَذِيذَةٌ جِدًّا.', tr: 'al-qahwatu ladhīdhatun jiddan.', en: 'The coffee is very good.' },
      p: [['الْقَهْوَةُ', 'al-qahwatu', 'the coffee', ''], ['لَذِيذَةٌ', 'ladhīdhatun', 'delicious', 'feminine, like قَهْوَة'], ['جِدًّا', 'jiddan', 'very', 'comes after the adjective']] },
    { id: 'st-ila', story: 'st1', theme: 'little', ar: 'إِلَى', tr: 'ilā', en: 'to, towards', pos: 'preposition',
      forms: [['to me', 'إِلَيَّ', 'ilayya'], ['see you!', 'إِلَى اللِّقَاءِ', 'ilā l-liqāʾ']], root: '—',
      s: { ar: 'أَذْهَبُ إِلَى الْمَكْتَبِ.', tr: 'adhhabu ilā l-maktabi.', en: 'I go to the office.' },
      p: [['أَذْهَبُ', 'adhhabu', 'I go', 'from ذَهَبَ'], ['إِلَى', 'ilā', 'to', 'the final ى is said ā; shortened to “ila” before الْ'], ['الْمَكْتَبِ', 'l-maktabi', 'the office', 'ends in ـِ after إِلَى']] }
  ];
  NEW.forEach(function (w) { window.WORDS.push(w); });

  window.STORIES = [
    { id: 'st1', title: 'A morning in Taipei', title_ar: 'صَبَاحٌ فِي تَايْبِيه', level: 'A1 Beginner',
      blurb: 'Antoine tells you about his day: coffee, the office, his languages… and Arabic in the evening.',
      sentences: [
        { ar: 'اِسْمِي أنطوان، وَأَنَا مِنْ بَلْجِيكَا.', tr: 'ismī Anṭwān, wa-anā min Baljīkā.', en: 'My name is Antoine, and I’m from Belgium.',
          p: [['اِسْمِي', 'ismī', 'my name', 'no word for “is”'], ['أنطوان', 'Anṭwān', 'Antoine', ''], ['وَأَنَا', 'wa-anā', 'and I', 'وَ joins the next word'], ['مِنْ بَلْجِيكَا', 'min Baljīkā', 'from Belgium', '']] },
        { ar: 'أَسْكُنُ فِي تَايْبِيه مُنْذُ سِتِّ سَنَوَاتٍ.', tr: 'askunu fī Tāybēh mundhu sitti sanawātin.', en: 'I’ve lived in Taipei for six years.',
          p: [['أَسْكُنُ', 'askunu', 'I live', 'present tense + مُنْذُ = “have been living”'], ['فِي تَايْبِيه', 'fī Tāybēh', 'in Taipei', ''], ['مُنْذُ', 'mundhu', 'for, since', ''], ['سِتِّ', 'sitti', 'six', 'no ة: سَنَة is feminine (the opposite-gender rule)'], ['سَنَوَاتٍ', 'sanawātin', 'years', 'plural of سَنَة, used after 3–10']] },
        { ar: 'كُلَّ صَبَاحٍ أَشْرَبُ قَهْوَةً مَعَ الْحَلِيبِ.', tr: 'kulla ṣabāḥin ashrabu qahwatan maʿa l-ḥalībi.', en: 'Every morning I drink a coffee with milk.',
          p: [['كُلَّ صَبَاحٍ', 'kulla ṣabāḥin', 'every morning', 'like كُلَّ يَوْمٍ, every day'], ['أَشْرَبُ', 'ashrabu', 'I drink', ''], ['قَهْوَةً', 'qahwatan', 'a coffee', 'ـً: the thing you drink'], ['مَعَ الْحَلِيبِ', 'maʿa l-ḥalībi', 'with milk', '']] },
        { ar: 'ثُمَّ أَذْهَبُ إِلَى الْمَكْتَبِ.', tr: 'thumma adhhabu ilā l-maktabi.', en: 'Then I go to the office.',
          p: [['ثُمَّ', 'thumma', 'then', ''], ['أَذْهَبُ', 'adhhabu', 'I go', 'from ذَهَبَ'], ['إِلَى الْمَكْتَبِ', 'ilā l-maktabi', 'to the office', '']] },
        { ar: 'عِنْدِي شَرِكَةٌ صَغِيرَةٌ، فِيهَا خَمْسَةُ مُوَظَّفِينَ.', tr: 'ʿindī sharikatun ṣaghīratun, fīhā khamsatu muwaẓẓafīna.', en: 'I have a small company with five employees.',
          p: [['عِنْدِي', 'ʿindī', 'I have', 'lit. “at me”'], ['شَرِكَةٌ صَغِيرَةٌ', 'sharikatun ṣaghīratun', 'a small company', 'feminine noun, feminine adjective'], ['فِيهَا', 'fīhā', 'in it (there are)', ''], ['خَمْسَةُ', 'khamsatu', 'five', 'with ة: مُوَظَّف is masculine'], ['مُوَظَّفِينَ', 'muwaẓẓafīna', 'employees', 'plural after 3–10']] },
        { ar: 'فِي الْمَكْتَبِ أَتَكَلَّمُ الصِّينِيَّةَ وَالْإِنْجِلِيزِيَّةَ.', tr: 'fi l-maktabi atakallamu ṣ-ṣīniyyata wa-l-injilīziyyata.', en: 'At the office I speak Chinese and English.',
          p: [['فِي الْمَكْتَبِ', 'fi l-maktabi', 'at the office', ''], ['أَتَكَلَّمُ', 'atakallamu', 'I speak', ''], ['الصِّينِيَّةَ', 'ṣ-ṣīniyyata', 'Chinese', ''], ['وَالْإِنْجِلِيزِيَّةَ', 'wa-l-injilīziyyata', 'and English', '']] },
        { ar: 'وَمَعَ عَائِلَتِي أَتَكَلَّمُ الْفَرَنْسِيَّةَ.', tr: 'wa-maʿa ʿāʾilatī atakallamu l-faransiyyata.', en: 'And with my family I speak French.',
          p: [['وَمَعَ', 'wa-maʿa', 'and with', ''], ['عَائِلَتِي', 'ʿāʾilatī', 'my family', 'عَائِلَة + ـِي'], ['أَتَكَلَّمُ', 'atakallamu', 'I speak', ''], ['الْفَرَنْسِيَّةَ', 'l-faransiyyata', 'French', '']] },
        { ar: 'وَفِي الْمَسَاءِ أَدْرُسُ الْعَرَبِيَّةَ قَلِيلًا.', tr: 'wa-fi l-masāʾi adrusu l-ʿarabiyyata qalīlan.', en: 'And in the evening I study a little Arabic.',
          p: [['وَفِي الْمَسَاءِ', 'wa-fi l-masāʾi', 'and in the evening', ''], ['أَدْرُسُ', 'adrusu', 'I study', 'from دَرَسَ'], ['الْعَرَبِيَّةَ', 'l-ʿarabiyyata', 'Arabic', ''], ['قَلِيلًا', 'qalīlan', 'a little', '']] },
        { ar: 'الْعَرَبِيَّةُ صَعْبَةٌ، لٰكِنَّهَا جَمِيلَةٌ جِدًّا!', tr: 'al-ʿarabiyyatu ṣaʿbatun, lākinnahā jamīlatun jiddan!', en: 'Arabic is hard, but it’s very beautiful!',
          p: [['الْعَرَبِيَّةُ', 'al-ʿarabiyyatu', 'Arabic', ''], ['صَعْبَةٌ', 'ṣaʿbatun', 'difficult', 'feminine, like الْعَرَبِيَّة'], ['لٰكِنَّهَا', 'lākinnahā', 'but it', 'لٰكِنَّ + ـهَا “it/her”'], ['جَمِيلَةٌ', 'jamīlatun', 'beautiful', ''], ['جِدًّا', 'jiddan', 'very', 'after the adjective']] },
        { ar: 'إِلَى اللِّقَاءِ غَدًا!', tr: 'ilā l-liqāʾi ghadan!', en: 'See you tomorrow!',
          p: [['إِلَى اللِّقَاءِ', 'ilā l-liqāʾi', 'see you', 'lit. “until the meeting”'], ['غَدًا', 'ghadan', 'tomorrow', '']] }
      ],
      questions: [
        { after: 0, prompt: 'Where is Antoine from?', arabic_context: 'مِنْ أَيْنَ أنطوان؟',
          options: ['Belgium', 'Taiwan', 'France', 'Jordan'], correct_index: 0,
          explanation: 'أَنَا مِنْ بَلْجِيكَا: “I’m from Belgium”. He lives in Taiwan.' },
        { after: 1, prompt: 'How long has he lived in Taipei?', arabic_context: null,
          options: ['Six years', 'Six months', 'Ten years', 'One year'], correct_index: 0,
          explanation: 'مُنْذُ سِتِّ سَنَوَاتٍ: “for six years”. سَنَوَات = years.' },
        { after: 2, prompt: 'What does he drink every morning?', arabic_context: null,
          options: ['قَهْوَة مَعَ الْحَلِيبِ', 'شَاي مَعَ الْحَلِيبِ', 'مَاء', 'قَهْوَة فَقَط'], correct_index: 0,
          explanation: 'أَشْرَبُ قَهْوَةً مَعَ الْحَلِيبِ: coffee with milk.' },
        { after: 4, prompt: 'How many employees does his company have?', arabic_context: null,
          options: ['5', '3', '10', '15'], correct_index: 0,
          explanation: 'خَمْسَةُ مُوَظَّفِينَ: five employees.' },
        { after: 6, prompt: 'Which language does he speak with his family?', arabic_context: null,
          options: ['الْفَرَنْسِيَّة', 'الصِّينِيَّة', 'الْإِنْجِلِيزِيَّة', 'الْعَرَبِيَّة'], correct_index: 0,
          explanation: 'وَمَعَ عَائِلَتِي أَتَكَلَّمُ الْفَرَنْسِيَّةَ: French with his family; Chinese and English at the office.' },
        { after: 8, prompt: 'What does Antoine think of Arabic?', arabic_context: null,
          options: ['Hard, but very beautiful', 'Easy and beautiful', 'Hard and boring', 'Very easy'], correct_index: 0,
          explanation: 'صَعْبَةٌ، لٰكِنَّهَا جَمِيلَةٌ جِدًّا: “hard, but very beautiful”.' }
      ],
      vocabulary: [
        { arabic: 'مُنْذُ', transliteration: 'mundhu', meaning: 'for, since', part_of_speech: 'preposition' },
        { arabic: 'سَنَة', transliteration: 'sana', meaning: 'year', part_of_speech: 'noun · feminine' },
        { arabic: 'صَبَاح', transliteration: 'ṣabāḥ', meaning: 'morning', part_of_speech: 'noun · masculine' },
        { arabic: 'ثُمَّ', transliteration: 'thumma', meaning: 'then', part_of_speech: 'conjunction' },
        { arabic: 'ذَهَبَ', transliteration: 'dhahaba', meaning: 'to go', part_of_speech: 'verb' },
        { arabic: 'إِلَى', transliteration: 'ilā', meaning: 'to', part_of_speech: 'preposition' },
        { arabic: 'مُوَظَّف', transliteration: 'muwaẓẓaf', meaning: 'employee', part_of_speech: 'noun · masculine' },
        { arabic: 'عَائِلَة', transliteration: 'ʿāʾila', meaning: 'family', part_of_speech: 'noun · feminine' },
        { arabic: 'مَسَاء', transliteration: 'masāʾ', meaning: 'evening', part_of_speech: 'noun · masculine' },
        { arabic: 'دَرَسَ', transliteration: 'darasa', meaning: 'to study', part_of_speech: 'verb' },
        { arabic: 'صَعْب', transliteration: 'ṣaʿb', meaning: 'difficult', part_of_speech: 'adjective' },
        { arabic: 'لٰكِنْ', transliteration: 'lākin', meaning: 'but', part_of_speech: 'conjunction' },
        { arabic: 'جِدًّا', transliteration: 'jiddan', meaning: 'very', part_of_speech: 'adverb' },
        { arabic: 'غَدًا', transliteration: 'ghadan', meaning: 'tomorrow', part_of_speech: 'adverb' },
        { arabic: 'إِلَى اللِّقَاء', transliteration: 'ilā l-liqāʾ', meaning: 'see you', part_of_speech: 'expression' }
      ] }
  ];
})();
