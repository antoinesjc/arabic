/*
  Numbers: always part of the vocabulary (not waiting for a lesson).
  The numbers already taught in Lessons 7 and 8 (1–10, 20, first) are unlocked here too,
  and the whole theme is put in counting order: 0, 1 … 19, 20, 30 … 90, 100, 200, 1,000, a million,
  half, number; then the ordinals first … tenth, last.
  Grammar used in the sentences:
    3–10   + plural noun, and the number takes the “opposite” gender  (ثَلَاثَةُ كُتُبٍ)
    11–99  + singular noun ending in ـًا                               (عِشْرُونَ طَالِبًا)
    100, 1,000, a million + singular noun ending in ـٍ               (مِئَةُ صَفْحَةٍ)
*/
(function () {
  'use strict';

  var N = [
    { id: 'n-0', same: 'sifr', v: 0, ar: 'صِفْر', tr: 'ṣifr', en: 'zero', pos: 'number', forms: [['digit', '٠', '0']], root: 'ص ف ر',
      note: 'Gave English “cipher” and “zero”, through Latin and Italian.',
      s: { ar: 'رَقْمِي يَبْدَأُ بِصِفْرٍ.', tr: 'raqmī yabdaʾu bi-ṣifrin.', en: 'My number starts with zero.' },
      p: [['رَقْمِي', 'raqmī', 'my number', 'رَقْم + ـِي = my'],
          ['يَبْدَأُ', 'yabdaʾu', 'starts', 'present of بَدَأَ'],
          ['بِصِفْرٍ', 'bi-ṣifrin', 'with zero', 'بِـ = with']] },

    { id: 'n-11', v: 11, ar: 'أَحَدَ عَشَرَ', tr: 'aḥada ʿashara', en: 'eleven', pos: 'number', forms: [['digits', '١١', '11'], ['with feminine nouns', 'إِحْدَى عَشْرَةَ', 'iḥdā ʿashrata']], root: 'أ ح د',
      s: { ar: 'فِي الصَّفِّ أَحَدَ عَشَرَ طَالِبًا.', tr: 'fi ṣ-ṣaffi aḥada ʿashara ṭāliban.', en: 'There are eleven students in the class.' },
      p: [['فِي الصَّفِّ', 'fi ṣ-ṣaffi', 'in the class', ''],
          ['أَحَدَ عَشَرَ', 'aḥada ʿashara', 'eleven', '11–19 always end in ـَ and never change'],
          ['طَالِبًا', 'ṭāliban', 'students', 'after 11–99 the noun is singular and ends in ـًا']] },

    { id: 'n-12', v: 12, ar: 'اِثْنَا عَشَرَ', tr: 'ithnā ʿashara', en: 'twelve', pos: 'number', forms: [['digits', '١٢', '12'], ['as object / after a preposition', 'اِثْنَيْ عَشَرَ', 'ithnay ʿashara'], ['with feminine nouns', 'اِثْنَتَا عَشْرَةَ', 'ithnatā ʿashrata']], root: 'ث ن ي',
      s: { ar: 'فِي السَّنَةِ اثْنَا عَشَرَ شَهْرًا.', tr: 'fi s-sanati thnā ʿashara shahran.', en: 'A year has twelve months.' },
      p: [['فِي السَّنَةِ', 'fi s-sanati', 'in the year', ''],
          ['اثْنَا عَشَرَ', 'thnā ʿashara', 'twelve', 'the only one of 11–19 that changes: اِثْنَيْ عَشَرَ after a preposition or as an object'],
          ['شَهْرًا', 'shahran', 'months', 'singular, ending in ـًا']] },

    { id: 'n-13', v: 13, ar: 'ثَلَاثَةَ عَشَرَ', tr: 'thalāthata ʿashara', en: 'thirteen', pos: 'number', forms: [['digits', '١٣', '13'], ['with feminine nouns', 'ثَلَاثَ عَشْرَةَ', 'thalātha ʿashrata']], root: 'ث ل ث',
      s: { ar: 'اِشْتَرَيْتُ ثَلَاثَةَ عَشَرَ كِتَابًا.', tr: 'ishtaraytu thalāthata ʿashara kitāban.', en: 'I bought thirteen books.' },
      p: [['اِشْتَرَيْتُ', 'ishtaraytu', 'I bought', 'ـتُ = I (past)'],
          ['ثَلَاثَةَ عَشَرَ', 'thalāthata ʿashara', 'thirteen', 'ثَلَاثَة has ة because كِتَاب is masculine (the “opposite gender” rule)'],
          ['كِتَابًا', 'kitāban', 'books', 'singular, ending in ـًا']] },

    { id: 'n-14', v: 14, ar: 'أَرْبَعَةَ عَشَرَ', tr: 'arbaʿata ʿashara', en: 'fourteen', pos: 'number', forms: [['digits', '١٤', '14'], ['with feminine nouns', 'أَرْبَعَ عَشْرَةَ', 'arbaʿa ʿashrata']], root: 'ر ب ع',
      s: { ar: 'يَفْتَحُ الْمَطْعَمُ بَعْدَ أَرْبَعَةَ عَشَرَ يَوْمًا.', tr: 'yaftaḥu l-maṭʿamu baʿda arbaʿata ʿashara yawman.', en: 'The restaurant opens in fourteen days.' },
      p: [['يَفْتَحُ', 'yaftaḥu', 'opens', 'the verb often comes first'],
          ['الْمَطْعَمُ', 'al-maṭʿamu', 'the restaurant', ''],
          ['بَعْدَ', 'baʿda', 'after, in', ''],
          ['أَرْبَعَةَ عَشَرَ', 'arbaʿata ʿashara', 'fourteen', ''],
          ['يَوْمًا', 'yawman', 'days', 'singular, ending in ـًا']] },

    { id: 'n-15', v: 15, ar: 'خَمْسَةَ عَشَرَ', tr: 'khamsata ʿashara', en: 'fifteen', pos: 'number', forms: [['digits', '١٥', '15'], ['with feminine nouns', 'خَمْسَ عَشْرَةَ', 'khamsa ʿashrata']], root: 'خ م س',
      s: { ar: 'فِي فَرِيقِ الرُّغْبِي خَمْسَةَ عَشَرَ لَاعِبًا.', tr: 'fī farīqi r-rughbī khamsata ʿashara lāʿiban.', en: 'A rugby team has fifteen players.' },
      p: [['فِي فَرِيقِ', 'fī farīqi', 'in the team (of)', 'فَرِيق = team'],
          ['الرُّغْبِي', 'r-rughbī', 'rugby', ''],
          ['خَمْسَةَ عَشَرَ', 'khamsata ʿashara', 'fifteen', ''],
          ['لَاعِبًا', 'lāʿiban', 'players', 'لَاعِب = player, from لَعِبَ “to play”']] },

    { id: 'n-16', v: 16, ar: 'سِتَّةَ عَشَرَ', tr: 'sittata ʿashara', en: 'sixteen', pos: 'number', forms: [['digits', '١٦', '16'], ['with feminine nouns', 'سِتَّ عَشْرَةَ', 'sitta ʿashrata']], root: 'س ت ت',
      s: { ar: 'قَرَأْتُ سِتَّةَ عَشَرَ كِتَابًا هٰذِهِ السَّنَةَ.', tr: 'qaraʾtu sittata ʿashara kitāban hādhihi s-sanata.', en: 'I read sixteen books this year.' },
      p: [['قَرَأْتُ', 'qaraʾtu', 'I read', 'past of قَرَأَ'],
          ['سِتَّةَ عَشَرَ', 'sittata ʿashara', 'sixteen', ''],
          ['كِتَابًا', 'kitāban', 'books', ''],
          ['هٰذِهِ السَّنَةَ', 'hādhihi s-sanata', 'this year', 'ends in ـَ: “(during) this year”']] },

    { id: 'n-17', v: 17, ar: 'سَبْعَةَ عَشَرَ', tr: 'sabʿata ʿashara', en: 'seventeen', pos: 'number', forms: [['digits', '١٧', '17'], ['with feminine nouns', 'سَبْعَ عَشْرَةَ', 'sabʿa ʿashrata']], root: 'س ب ع',
      s: { ar: 'فِي الْمَكْتَبِ سَبْعَةَ عَشَرَ مُوَظَّفًا.', tr: 'fi l-maktabi sabʿata ʿashara muwaẓẓafan.', en: 'There are seventeen employees in the office.' },
      p: [['فِي الْمَكْتَبِ', 'fi l-maktabi', 'in the office', ''],
          ['سَبْعَةَ عَشَرَ', 'sabʿata ʿashara', 'seventeen', ''],
          ['مُوَظَّفًا', 'muwaẓẓafan', 'employees', 'مُوَظَّف = employee']] },

    { id: 'n-18', v: 18, ar: 'ثَمَانِيَةَ عَشَرَ', tr: 'thamāniyata ʿashara', en: 'eighteen', pos: 'number', forms: [['digits', '١٨', '18'], ['with feminine nouns', 'ثَمَانِيَ عَشْرَةَ', 'thamāniya ʿashrata']], root: 'ث م ن',
      s: { ar: 'عُمْرُهُ ثَمَانِيَةَ عَشَرَ عَامًا.', tr: 'ʿumruhu thamāniyata ʿashara ʿāman.', en: 'He is eighteen years old.' },
      p: [['عُمْرُهُ', 'ʿumruhu', 'his age', 'عُمْر = age; ـهُ = his'],
          ['ثَمَانِيَةَ عَشَرَ', 'thamāniyata ʿashara', 'eighteen', ''],
          ['عَامًا', 'ʿāman', 'years', 'عَام = year (masculine); سَنَة is the feminine word']] },

    { id: 'n-19', v: 19, ar: 'تِسْعَةَ عَشَرَ', tr: 'tisʿata ʿashara', en: 'nineteen', pos: 'number', forms: [['digits', '١٩', '19'], ['with feminine nouns', 'تِسْعَ عَشْرَةَ', 'tisʿa ʿashrata']], root: 'ت س ع',
      s: { ar: 'فِي الْعِمَارَةِ تِسْعَةَ عَشَرَ طَابِقًا.', tr: 'fi l-ʿimārati tisʿata ʿashara ṭābiqan.', en: 'The building has nineteen floors.' },
      p: [['فِي الْعِمَارَةِ', 'fi l-ʿimārati', 'in the building', 'عِمَارَة = apartment building'],
          ['تِسْعَةَ عَشَرَ', 'tisʿata ʿashara', 'nineteen', ''],
          ['طَابِقًا', 'ṭābiqan', 'floors', 'طَابِق = floor, storey']] },

    { id: 'n-30', v: 30, ar: 'ثَلَاثُونَ', tr: 'thalāthūna', en: 'thirty', pos: 'number', forms: [['digits', '٣٠', '30'], ['as object / after a preposition', 'ثَلَاثِينَ', 'thalāthīna']], root: 'ث ل ث',
      s: { ar: 'فِي الشَّهْرِ ثَلَاثُونَ يَوْمًا.', tr: 'fi sh-shahri thalāthūna yawman.', en: 'A month has thirty days.' },
      p: [['فِي الشَّهْرِ', 'fi sh-shahri', 'in the month', ''],
          ['ثَلَاثُونَ', 'thalāthūna', 'thirty', 'the tens end in ـُونَ, or ـِينَ after a preposition or as an object'],
          ['يَوْمًا', 'yawman', 'days', 'singular, ending in ـًا']] },

    { id: 'n-40', v: 40, ar: 'أَرْبَعُونَ', tr: 'arbaʿūna', en: 'forty', pos: 'number', forms: [['digits', '٤٠', '40'], ['as object / after a preposition', 'أَرْبَعِينَ', 'arbaʿīna']], root: 'ر ب ع',
      s: { ar: 'الرِّحْلَةُ أَرْبَعُونَ دَقِيقَةً.', tr: 'ar-riḥlatu arbaʿūna daqīqatan.', en: 'The trip is forty minutes.' },
      p: [['الرِّحْلَةُ', 'ar-riḥlatu', 'the trip', ''],
          ['أَرْبَعُونَ', 'arbaʿūna', 'forty', 'the tens are the same for masculine and feminine nouns'],
          ['دَقِيقَةً', 'daqīqatan', 'minutes', 'singular, ending in ـَةً']] },

    { id: 'n-50', v: 50, ar: 'خَمْسُونَ', tr: 'khamsūna', en: 'fifty', pos: 'number', forms: [['digits', '٥٠', '50'], ['as object / after a preposition', 'خَمْسِينَ', 'khamsīna']], root: 'خ م س',
      s: { ar: 'هٰذَا الْكِتَابُ بِخَمْسِينَ دُولَارًا.', tr: 'hādhā l-kitābu bi-khamsīna dūlāran.', en: 'This book costs fifty dollars.' },
      p: [['هٰذَا الْكِتَابُ', 'hādhā l-kitābu', 'this book', ''],
          ['بِخَمْسِينَ', 'bi-khamsīna', 'for fifty', 'after بِـ the ending becomes ـِينَ'],
          ['دُولَارًا', 'dūlāran', 'dollars', '']] },

    { id: 'n-60', v: 60, ar: 'سِتُّونَ', tr: 'sittūna', en: 'sixty', pos: 'number', forms: [['digits', '٦٠', '60'], ['as object / after a preposition', 'سِتِّينَ', 'sittīna']], root: 'س ت ت',
      s: { ar: 'فِي السَّاعَةِ سِتُّونَ دَقِيقَةً.', tr: 'fi s-sāʿati sittūna daqīqatan.', en: 'An hour has sixty minutes.' },
      p: [['فِي السَّاعَةِ', 'fi s-sāʿati', 'in the hour', ''],
          ['سِتُّونَ', 'sittūna', 'sixty', ''],
          ['دَقِيقَةً', 'daqīqatan', 'minutes', '']] },

    { id: 'n-70', v: 70, ar: 'سَبْعُونَ', tr: 'sabʿūna', en: 'seventy', pos: 'number', forms: [['digits', '٧٠', '70'], ['as object / after a preposition', 'سَبْعِينَ', 'sabʿīna']], root: 'س ب ع',
      s: { ar: 'عُمْرُ جَدِّي سَبْعُونَ سَنَةً.', tr: 'ʿumru jaddī sabʿūna sanatan.', en: 'My grandfather is seventy.' },
      p: [['عُمْرُ', 'ʿumru', 'the age (of)', ''],
          ['جَدِّي', 'jaddī', 'my grandfather', 'جَدّ = grandfather'],
          ['سَبْعُونَ', 'sabʿūna', 'seventy', ''],
          ['سَنَةً', 'sanatan', 'years', '']] },

    { id: 'n-80', v: 80, ar: 'ثَمَانُونَ', tr: 'thamānūna', en: 'eighty', pos: 'number', forms: [['digits', '٨٠', '80'], ['as object / after a preposition', 'ثَمَانِينَ', 'thamānīna']], root: 'ث م ن',
      s: { ar: 'فِي الْمَكْتَبَةِ ثَمَانُونَ كُرْسِيًّا.', tr: 'fi l-maktabati thamānūna kursiyyan.', en: 'The library has eighty chairs.' },
      p: [['فِي الْمَكْتَبَةِ', 'fi l-maktabati', 'in the library', 'مَكْتَبَة = library, also bookshop'],
          ['ثَمَانُونَ', 'thamānūna', 'eighty', ''],
          ['كُرْسِيًّا', 'kursiyyan', 'chairs', 'كُرْسِيّ = chair']] },

    { id: 'n-90', v: 90, ar: 'تِسْعُونَ', tr: 'tisʿūna', en: 'ninety', pos: 'number', forms: [['digits', '٩٠', '90'], ['as object / after a preposition', 'تِسْعِينَ', 'tisʿīna']], root: 'ت س ع',
      s: { ar: 'نَجَحَ تِسْعُونَ طَالِبًا فِي الِامْتِحَانِ.', tr: 'najaḥa tisʿūna ṭāliban fi l-imtiḥāni.', en: 'Ninety students passed the exam.' },
      p: [['نَجَحَ', 'najaḥa', 'passed, succeeded', 'a verb before its subject stays singular'],
          ['تِسْعُونَ', 'tisʿūna', 'ninety', ''],
          ['طَالِبًا', 'ṭāliban', 'students', ''],
          ['فِي الِامْتِحَانِ', 'fi l-imtiḥāni', 'in the exam', '']] },

    { id: 'n-100', v: 100, ar: 'مِئَة', tr: 'miʾa', en: 'a hundred', pos: 'number', forms: [['digits', '١٠٠', '100'], ['older spelling', 'مِائَة', 'miʾa'], ['plural', 'مِئَات', 'miʾāt']], root: 'م أ ي',
      s: { ar: 'فِي هٰذَا الْكِتَابِ مِئَةُ صَفْحَةٍ.', tr: 'fī hādhā l-kitābi miʾatu ṣafḥatin.', en: 'This book has a hundred pages.' },
      p: [['فِي هٰذَا الْكِتَابِ', 'fī hādhā l-kitābi', 'in this book', ''],
          ['مِئَةُ', 'miʾatu', 'a hundred', ''],
          ['صَفْحَةٍ', 'ṣafḥatin', 'pages', 'after 100 the noun is singular and ends in ـٍ']] },

    { id: 'n-200', v: 200, ar: 'مِئَتَان', tr: 'miʾatān', en: 'two hundred', pos: 'number', forms: [['digits', '٢٠٠', '200'], ['as object / after a preposition', 'مِئَتَيْن', 'miʾatayn']], root: 'م أ ي',
      s: { ar: 'دَفَعْتُ مِئَتَيْ دُولَارٍ.', tr: 'dafaʿtu miʾatay dūlārin.', en: 'I paid two hundred dollars.' },
      p: [['دَفَعْتُ', 'dafaʿtu', 'I paid', 'past of دَفَعَ'],
          ['مِئَتَيْ', 'miʾatay', 'two hundred', 'object form, which drops its ن before the noun'],
          ['دُولَارٍ', 'dūlārin', 'dollars', 'singular, ending in ـٍ']] },

    { id: 'n-1000', v: 1000, ar: 'أَلْف', tr: 'alf', en: 'a thousand', pos: 'number', forms: [['digits', '١٠٠٠', '1000'], ['plural', 'آلَاف', 'ālāf']], root: 'أ ل ف',
      note: 'أَلْف لَيْلَة وَلَيْلَة = “A Thousand and One Nights”.',
      s: { ar: 'أَلْفُ شُكْرٍ يَا صَدِيقِي!', tr: 'alfu shukrin yā ṣadīqī!', en: 'A thousand thanks, my friend!' },
      p: [['أَلْفُ', 'alfu', 'a thousand', ''],
          ['شُكْرٍ', 'shukrin', 'thanks', 'singular, ending in ـٍ, as after مِئَة'],
          ['يَا صَدِيقِي', 'yā ṣadīqī', 'my friend', '']] },

    { id: 'n-mil', v: 1e6, ar: 'مِلْيُون', tr: 'milyūn', en: 'a million', pos: 'number', forms: [['plural', 'مَلَايِين', 'malāyīn']], root: '—',
      s: { ar: 'يَسْكُنُ فِي الْمَدِينَةِ مِلْيُونُ شَخْصٍ.', tr: 'yaskunu fi l-madīnati milyūnu shakhṣin.', en: 'A million people live in the city.' },
      p: [['يَسْكُنُ', 'yaskunu', 'lives', ''],
          ['فِي الْمَدِينَةِ', 'fi l-madīnati', 'in the city', ''],
          ['مِلْيُونُ', 'milyūnu', 'a million', ''],
          ['شَخْصٍ', 'shakhṣin', 'people', 'شَخْص = person; singular, ending in ـٍ']] },

    { id: 'n-half', v: 1e6 + 1, ar: 'نِصْف', tr: 'niṣf', en: 'half', pos: 'noun · masculine', forms: [['a third', 'ثُلْث', 'thulth'], ['a quarter', 'رُبْع', 'rubʿ']], root: 'ن ص ف',
      s: { ar: 'السَّاعَةُ الثَّالِثَةُ وَالنِّصْفُ.', tr: 'as-sāʿatu th-thālithatu wa-n-niṣfu.', en: 'It’s half past three.' },
      p: [['السَّاعَةُ', 'as-sāʿatu', 'the hour, it’s', ''],
          ['الثَّالِثَةُ', 'th-thālithatu', 'the third', 'clock times use “the third hour”'],
          ['وَالنِّصْفُ', 'wa-n-niṣfu', 'and a half', 'وَالرُّبْعُ = quarter past']] },

    { id: 'n-adad', v: 1e6 + 2, ar: 'عَدَد', tr: 'ʿadad', en: 'number, amount', pos: 'noun · masculine', forms: [['plural', 'أَعْدَاد', 'aʿdād']], root: 'ع د د',
      note: 'عَدَد is a quantity (“how many”); رَقْم is a written number (phone, page, room).',
      s: { ar: 'مَا عَدَدُ الطُّلَّابِ فِي الصَّفِّ؟', tr: 'mā ʿadadu ṭ-ṭullābi fi ṣ-ṣaffi?', en: 'How many students are in the class?' },
      p: [['مَا', 'mā', 'what (is)', ''],
          ['عَدَدُ', 'ʿadadu', 'the number (of)', ''],
          ['الطُّلَّابِ', 'ṭ-ṭullābi', 'the students', 'plural of طَالِب'],
          ['فِي الصَّفِّ', 'fi ṣ-ṣaffi', 'in the class', '']] },

    // ordinals (first = أَوَّل comes from Lesson 8)
    { id: 'n-2nd', v: 2e6 + 2, ar: 'ثَانٍ', tr: 'thānin', en: 'second', pos: 'ordinal number', forms: [['with “the”', 'الثَّانِي', 'ath-thānī'], ['feminine', 'ثَانِيَة', 'thāniya']], root: 'ث ن ي',
      s: { ar: 'هٰذَا دَرْسِي الثَّانِي.', tr: 'hādhā darsī th-thānī.', en: 'This is my second lesson.' },
      p: [['هٰذَا', 'hādhā', 'this (is)', ''],
          ['دَرْسِي', 'darsī', 'my lesson', 'دَرْس = lesson'],
          ['الثَّانِي', 'th-thānī', 'the second', 'ordinals follow the noun, like adjectives']] },
    { id: 'n-3rd', v: 2e6 + 3, ar: 'ثَالِث', tr: 'thālith', en: 'third', pos: 'ordinal number', forms: [['feminine', 'ثَالِثَة', 'thālitha']], root: 'ث ل ث',
      s: { ar: 'أَسْكُنُ فِي الطَّابِقِ الثَّالِثِ.', tr: 'askunu fi ṭ-ṭābiqi th-thālithi.', en: 'I live on the third floor.' },
      p: [['أَسْكُنُ', 'askunu', 'I live', ''],
          ['فِي الطَّابِقِ', 'fi ṭ-ṭābiqi', 'on the floor', ''],
          ['الثَّالِثِ', 'th-thālithi', 'the third', 'takes the same ending as its noun']] },
    { id: 'n-4th', v: 2e6 + 4, ar: 'رَابِع', tr: 'rābiʿ', en: 'fourth', pos: 'ordinal number', forms: [['feminine', 'رَابِعَة', 'rābiʿa']], root: 'ر ب ع',
      s: { ar: 'هٰذِهِ الْمَرَّةُ الرَّابِعَةُ.', tr: 'hādhihi l-marratu r-rābiʿatu.', en: 'This is the fourth time.' },
      p: [['هٰذِهِ', 'hādhihi', 'this (is)', ''],
          ['الْمَرَّةُ', 'l-marratu', 'the time', 'مَرَّة = a time, an occasion'],
          ['الرَّابِعَةُ', 'r-rābiʿatu', 'the fourth', 'feminine, like مَرَّة']] },
    { id: 'n-5th', v: 2e6 + 5, ar: 'خَامِس', tr: 'khāmis', en: 'fifth', pos: 'ordinal number', forms: [['feminine', 'خَامِسَة', 'khāmisa']], root: 'خ م س',
      s: { ar: 'جَلَسْتُ فِي الصَّفِّ الْخَامِسِ.', tr: 'jalastu fi ṣ-ṣaffi l-khāmisi.', en: 'I sat in the fifth row.' },
      p: [['جَلَسْتُ', 'jalastu', 'I sat', ''],
          ['فِي الصَّفِّ', 'fi ṣ-ṣaffi', 'in the row', 'صَفّ = row, or class'],
          ['الْخَامِسِ', 'l-khāmisi', 'the fifth', '']] },
    { id: 'n-6th', v: 2e6 + 6, ar: 'سَادِس', tr: 'sādis', en: 'sixth', pos: 'ordinal number', forms: [['feminine', 'سَادِسَة', 'sādisa']], root: 'س د س',
      note: 'Comes from an old form of six, which is why it has د where سِتَّة has تّ.',
      s: { ar: 'أَخُوهَا فِي الصَّفِّ السَّادِسِ.', tr: 'akhūhā fi ṣ-ṣaffi s-sādisi.', en: 'Her brother is in sixth grade.' },
      p: [['أَخُوهَا', 'akhūhā', 'her brother', 'أَخ becomes أَخُو before ـهَا “her”'],
          ['فِي الصَّفِّ', 'fi ṣ-ṣaffi', 'in the class, grade', ''],
          ['السَّادِسِ', 's-sādisi', 'the sixth', '']] },
    { id: 'n-7th', v: 2e6 + 7, ar: 'سَابِع', tr: 'sābiʿ', en: 'seventh', pos: 'ordinal number', forms: [['feminine', 'سَابِعَة', 'sābiʿa']], root: 'س ب ع',
      s: { ar: 'الْمَكْتَبُ فِي الطَّابِقِ السَّابِعِ.', tr: 'al-maktabu fi ṭ-ṭābiqi s-sābiʿi.', en: 'The office is on the seventh floor.' },
      p: [['الْمَكْتَبُ', 'al-maktabu', 'the office', ''],
          ['فِي الطَّابِقِ', 'fi ṭ-ṭābiqi', 'on the floor', ''],
          ['السَّابِعِ', 's-sābiʿi', 'the seventh', '']] },
    { id: 'n-8th', v: 2e6 + 8, ar: 'ثَامِن', tr: 'thāmin', en: 'eighth', pos: 'ordinal number', forms: [['feminine', 'ثَامِنَة', 'thāmina']], root: 'ث م ن',
      s: { ar: 'الْفَصْلُ الثَّامِنُ طَوِيلٌ.', tr: 'al-faṣlu th-thāminu ṭawīlun.', en: 'The eighth chapter is long.' },
      p: [['الْفَصْلُ', 'al-faṣlu', 'the chapter', 'also “season”'],
          ['الثَّامِنُ', 'th-thāminu', 'the eighth', ''],
          ['طَوِيلٌ', 'ṭawīlun', 'long', '']] },
    { id: 'n-9th', v: 2e6 + 9, ar: 'تَاسِع', tr: 'tāsiʿ', en: 'ninth', pos: 'ordinal number', forms: [['feminine', 'تَاسِعَة', 'tāsiʿa']], root: 'ت س ع',
      s: { ar: 'السَّاعَةُ التَّاسِعَةُ الْآنَ.', tr: 'as-sāʿatu t-tāsiʿatu l-āna.', en: 'It’s nine o’clock now.' },
      p: [['السَّاعَةُ', 'as-sāʿatu', 'the hour, it’s', ''],
          ['التَّاسِعَةُ', 't-tāsiʿatu', 'the ninth', 'feminine, like سَاعَة: clock times use ordinals'],
          ['الْآنَ', 'l-āna', 'now', '']] },
    { id: 'n-10th', v: 2e6 + 10, ar: 'عَاشِر', tr: 'ʿāshir', en: 'tenth', pos: 'ordinal number', forms: [['feminine', 'عَاشِرَة', 'ʿāshira']], root: 'ع ش ر',
      s: { ar: 'هٰذَا عِيدُ مِيلَادِهِ الْعَاشِرُ.', tr: 'hādhā ʿīdu mīlādihi l-ʿāshiru.', en: 'This is his tenth birthday.' },
      p: [['هٰذَا', 'hādhā', 'this (is)', ''],
          ['عِيدُ مِيلَادِهِ', 'ʿīdu mīlādihi', 'his birthday', 'lit. “the feast of his birth”'],
          ['الْعَاشِرُ', 'l-ʿāshiru', 'the tenth', '']] },
    { id: 'n-last', v: 2e6 + 99, ar: 'أَخِير', tr: 'akhīr', en: 'last', pos: 'adjective', forms: [['feminine', 'أَخِيرَة', 'akhīra']], root: 'أ خ ر',
      s: { ar: 'هٰذَا السُّؤَالُ الْأَخِيرُ.', tr: 'hādhā s-suʾālu l-akhīru.', en: 'This is the last question.' },
      p: [['هٰذَا', 'hādhā', 'this (is)', ''],
          ['السُّؤَالُ', 's-suʾālu', 'the question', ''],
          ['الْأَخِيرُ', 'l-akhīru', 'the last', '']] }
  ];

  // numbers first met in a lesson: their place in the counting order
  var LESSON_V = { 'lw-1': 1, 'lw-2': 2, 'lw-3': 3, 'lw-4': 4, 'lw-5': 5, 'lw-6': 6, 'lw-7': 7, 'lw-8': 8, 'lw-9': 9, 'lw-10': 10,
    'lw-ishrun': 20, 'lw-awwal': 2e6 + 1 };

  var W = window.WORDS;
  N.forEach(function (n) {
    W.push({ id: n.id, theme: 'numbers', ar: n.ar, tr: n.tr, en: n.en, pos: n.pos, forms: n.forms, root: n.root,
      note: n.note, s: n.s, p: n.p, always: true, v: n.v, same: n.same });
  });
  W.forEach(function (w) { if (LESSON_V[w.id] != null) { w.always = true; w.v = LESSON_V[w.id]; } });

  // put the numbers theme in counting order (other themes keep their order)
  var nums = W.filter(function (w) { return w.theme === 'numbers'; }).sort(function (a, b) { return (a.v || 0) - (b.v || 0); });
  var rest = W.filter(function (w) { return w.theme !== 'numbers'; });
  W.length = 0;
  rest.concat(nums).forEach(function (w) { W.push(w); });
})();
