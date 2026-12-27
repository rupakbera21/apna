import type { SupportedLocale } from "../languages";

export interface UiCatalog {
  nav: {
    ghar: string;
    yaadein: string;
    calls: string;
    family: string;
    recordAria: string;
  };
  home: {
    familyRadio: string;
    listenIn: string;
    openRadio: string;
    original: string;
    sendNote: string;
    addMemory: string;
    planCall: string;
    seeRecipe: string;
    askDadi: string;
    latestFromHome: string;
    switchPerson: string;
    demoSuffix: string;
    pickleTitle: string;
    pickleQuestion: string;
    emptyFeed: string;
  };
  language: {
    myLanguage: string;
    chooseLanguage: string;
    searchPlaceholder: string;
    listenOverride: string;
    useAsDefault: string;
    noMatches: string;
    close: string;
    savedToast: string;
  };
  dadi: {
    listenFamily: string;
    reply: string;
    memories: string;
    whatToAsk: string;
    exitSimple: string;
    noNotes: string;
  };
  common: {
    back: string;
    cancel: string;
    save: string;
    done: string;
    loading: string;
    tryAgain: string;
    aiNarration: string;
    originalRecording: string;
    demoNote: string;
  };
}

export const UI_CATALOGS: Record<SupportedLocale, UiCatalog> = {
  "en-IN": {
    nav: { ghar: "Home", yaadein: "Yaadein", calls: "Calls", family: "Family", recordAria: "Record voice note" },
    home: {
      familyRadio: "Family radio",
      listenIn: "Listen in {lang}",
      openRadio: "Open radio",
      original: "Original",
      sendNote: "Send a note",
      addMemory: "Add a memory",
      planCall: "Plan a call",
      seeRecipe: "See recipe",
      askDadi: "Ask Dadi",
      latestFromHome: "Latest from home",
      switchPerson: "Switch person",
      demoSuffix: "Demo",
      pickleTitle: "Dadi’s mango pickle",
      pickleQuestion: "When does the masala go in?",
      emptyFeed: "No updates yet. Send the first voice note.",
    },
    language: {
      myLanguage: "My language",
      chooseLanguage: "Choose language",
      searchPlaceholder: "Search language (e.g. Bangla, Tamil, Oriya)",
      listenOverride: "Listen in another language",
      useAsDefault: "Use as my default",
      noMatches: "No matching language found.",
      close: "Close",
      savedToast: "Language updated to {lang}",
    },
    dadi: {
      listenFamily: "Listen to family",
      reply: "Reply",
      memories: "Memories",
      whatToAsk: "What shall I ask?",
      exitSimple: "Exit simple view",
      noNotes: "No new updates yet.",
    },
    common: {
      back: "Back",
      cancel: "Cancel",
      save: "Save",
      done: "Done",
      loading: "Loading…",
      tryAgain: "Try again",
      aiNarration: "AI narration",
      originalRecording: "Original recording",
      demoNote: "Demo only · cleared on reload",
    },
  },
  "hi-IN": {
    nav: { ghar: "घर", yaadein: "यादें", calls: "कॉल", family: "परिवार", recordAria: "आवाज़ संदेश रिकॉर्ड करें" },
    home: {
      familyRadio: "परिवार रेडियो",
      listenIn: "{lang} में सुनें",
      openRadio: "रेडियो खोलें",
      original: "असली आवाज़",
      sendNote: "संदेश भेजें",
      addMemory: "याद जोड़ें",
      planCall: "कॉल तय करें",
      seeRecipe: "रेसिपी देखें",
      askDadi: "दादी से पूछें",
      latestFromHome: "घर से ताज़ा ख़बरें",
      switchPerson: "सदस्य बदलें",
      demoSuffix: "डेमो",
      pickleTitle: "दादी का आम का अचार",
      pickleQuestion: "मसाला कब डालना है?",
      emptyFeed: "अभी कोई संदेश नहीं है। पहला संदेश भेजें।",
    },
    language: {
      myLanguage: "मेरी भाषा",
      chooseLanguage: "भाषा चुनें",
      searchPlaceholder: "भाषा खोजें (जैसे বাংলা, Tamil, Oriya)",
      listenOverride: "दूसरी भाषा में सुनें",
      useAsDefault: "इसे मेरी मुख्य भाषा बनाएँ",
      noMatches: "कोई मिलती भाषा नहीं मिली।",
      close: "बंद करें",
      savedToast: "भाषा {lang} चुनी गई",
    },
    dadi: {
      listenFamily: "घर की ख़बर सुनें",
      reply: "जवाब भेजें",
      memories: "यादें",
      whatToAsk: "क्या पूछूँ?",
      exitSimple: "सरल दृश्य से बाहर आएँ",
      noNotes: "अभी कोई नया संदेश नहीं है।",
    },
    common: {
      back: "वापस",
      cancel: "रद्द करें",
      save: "सहेजें",
      done: "हो गया",
      loading: "लोड हो रहा है…",
      tryAgain: "फिर कोशिश करें",
      aiNarration: "AI आवाज़",
      originalRecording: "असली रिकॉर्डिंग",
      demoNote: "केवल डेमो · रीलोड पर हट जाएगा",
    },
  },
  "bn-IN": {
    nav: { ghar: "বাড়ি", yaadein: "স্মৃতি", calls: "কল", family: "পরিবার", recordAria: "ভয়েস নোট রেকর্ড করুন" },
    home: {
      familyRadio: "পারিবারিক রেডিও",
      listenIn: "{lang}-এ শুনুন",
      openRadio: "রেডিও খুলুন",
      original: "আসল কণ্ঠ",
      sendNote: "বার্তা পাঠান",
      addMemory: "স্মৃতি যোগ করুন",
      planCall: "কল ঠিক করুন",
      seeRecipe: "রেসিপি দেখুন",
      askDadi: "ঠাম্মাকে জিজ্ঞাসা করুন",
      latestFromHome: "বাড়ির সাম্প্রতিক খবর",
      switchPerson: "সদস্য বদলান",
      demoSuffix: "ডেমো",
      pickleTitle: "ঠাম্মার আমের আচার",
      pickleQuestion: "মশলা কখন দিতে হবে?",
      emptyFeed: "এখনও কোনো খবর নেই। প্রথম বার্তা পাঠান।",
    },
    language: {
      myLanguage: "আমার ভাষা",
      chooseLanguage: "ভাষা বেছে নিন",
      searchPlaceholder: "ভাষা খুঁজুন (যেমন বাংলা, Hindi, Tamil)",
      listenOverride: "অন্য ভাষায় শুনুন",
      useAsDefault: "এটিকে আমার মূল ভাষা করুন",
      noMatches: "কোনো ভাষা পাওয়া যায়নি।",
      close: "বন্ধ করুন",
      savedToast: "ভাষা {lang} নির্বাচিত হয়েছে",
    },
    dadi: {
      listenFamily: "পরিবারের খবর শুনুন",
      reply: "উত্তর দিন",
      memories: "স্মৃতি",
      whatToAsk: "কী জিজ্ঞাসা করব?",
      exitSimple: "সহজ ভিউ বন্ধ করুন",
      noNotes: "এখনও কোনো নতুন খবর নেই।",
    },
    common: {
      back: "ফিরে যান",
      cancel: "বাতিল",
      save: "সংরক্ষণ",
      done: "সম্পন্ন",
      loading: "লোড হচ্ছে…",
      tryAgain: "আবার চেষ্টা করুন",
      aiNarration: "AI কণ্ঠ",
      originalRecording: "আসল রেকর্ডিং",
      demoNote: "শুধু ডেমো · রিলোডে মুছে যাবে",
    },
  },
  "ta-IN": {
    nav: { ghar: "வீடு", yaadein: "நினைவுகள்", calls: "அழைப்பு", family: "குடும்பம்", recordAria: "குரல் குறிப்பைப் பதிவு செய்க" },
    home: {
      familyRadio: "குடும்ப வானொலி",
      listenIn: "{lang}-இல் கேளுங்கள்",
      openRadio: "வானொலியைத் திற",
      original: "அசல் குரல்",
      sendNote: "செய்தி அனுப்பு",
      addMemory: "நினைவு சேர்",
      planCall: "அழைப்பு திட்டமிடு",
      seeRecipe: "செய்முறை பார்",
      askDadi: "பாட்டியிடம் கேள்",
      latestFromHome: "வீட்டின் சமீபத்திய செய்திகள்",
      switchPerson: "நபரை மாற்று",
      demoSuffix: "டெமோ",
      pickleTitle: "பாட்டியின் மாங்காய் ஊறுகாய்",
      pickleQuestion: "மசாலா எப்போது சேர்க்கணும்?",
      emptyFeed: "இன்னும் செய்திகள் இல்லை. முதல் செய்தியை அனுப்புங்கள்.",
    },
    language: {
      myLanguage: "என் மொழி",
      chooseLanguage: "மொழியைத் தேர்ந்தெடுக்கவும்",
      searchPlaceholder: "மொழி தேடு (எ.கா. Tamil, Hindi, Bangla)",
      listenOverride: "வேறு மொழியில் கேளுங்கள்",
      useAsDefault: "இதை இயல்புநிலை மொழியாக்கு",
      noMatches: "பொருந்தும் மொழி இல்லை.",
      close: "மூடு",
      savedToast: "மொழி {lang} ஆக மாற்றப்பட்டது",
    },
    dadi: {
      listenFamily: "குடும்ப செய்தி கேள்",
      reply: "பதில் அனுப்பு",
      memories: "நினைவுகள்",
      whatToAsk: "என்ன கேட்பது?",
      exitSimple: "எளிய பார்வையிலிருந்து வெளியேறு",
      noNotes: "புதிய செய்திகள் எதுவும் இல்லை.",
    },
    common: {
      back: "பின்",
      cancel: "ரத்து",
      save: "சேமி",
      done: "முடிந்தது",
      loading: "ஏற்றப்படுகிறது…",
      tryAgain: "மீண்டும் முயற்சிக்கவும்",
      aiNarration: "AI குரல்",
      originalRecording: "அசல் பதிவு",
      demoNote: "டெமோ மட்டும் · ரீலோடில் அழிக்கப்படும்",
    },
  },
  "te-IN": {
    nav: { ghar: "ఇల్లు", yaadein: "జ్ఞాపకాలు", calls: "కాల్స్", family: "కుటుంబం", recordAria: "వాయిస్ నోట్ రికార్డ్ చేయండి" },
    home: {
      familyRadio: "కుటుంబ రేడియో",
      listenIn: "{lang}లో వినండి",
      openRadio: "రేడియో తెరవండి",
      original: "అసలు గొంతు",
      sendNote: "సందేశం పంపండి",
      addMemory: "జ్ఞాపకం చేర్చండి",
      planCall: "కాల్ ప్లాన్ చేయండి",
      seeRecipe: "వంటకం చూడండి",
      askDadi: "నానమ్మను అడగండి",
      latestFromHome: "ఇంటి తాజా విశేషాలు",
      switchPerson: "వ్యక్తిని మార్చండి",
      demoSuffix: "డెమో",
      pickleTitle: "నానమ్మ మామిడికాయ ఊరగాయ",
      pickleQuestion: "మసాలా ఎప్పుడు కలపాలి?",
      emptyFeed: "ఇంకా అప్‌డేట్‌లు లేవు. మొదటి సందేశం పంపండి.",
    },
    language: {
      myLanguage: "నా భాష",
      chooseLanguage: "భాషను ఎంచుకోండి",
      searchPlaceholder: "భాష వెతకండి (ఉదా. Telugu, Hindi, Bangla)",
      listenOverride: "వేరే భాషలో వినండి",
      useAsDefault: "దీనిని నా ప్రధాన భాషగా ఉంచండి",
      noMatches: "సరిపోయే భాష కనిపించలేదు.",
      close: "మూసివేయి",
      savedToast: "భాష {lang}కి మార్చబడింది",
    },
    dadi: {
      listenFamily: "కుటుంబ వార్తలు వినండి",
      reply: "సమాధానం పంపండి",
      memories: "జ్ఞాపకాలు",
      whatToAsk: "ఏం అడగాలి?",
      exitSimple: "సులభ వీక్షణ నుండి బయటకు రండి",
      noNotes: "కొత్త విశేషాలు ఇంకా లేవు.",
    },
    common: {
      back: "వెనుకకు",
      cancel: "రద్దు",
      save: "సేవ్",
      done: "పూర్తయింది",
      loading: "లోడ్ అవుతోంది…",
      tryAgain: "మళ్ళీ ప్రయత్నించండి",
      aiNarration: "AI గొంతు",
      originalRecording: "అసలు రికార్డింగ్",
      demoNote: "డెమో మాత్రమే · రీలోడ్ చేస్తే పోతుంది",
    },
  },
  "kn-IN": {
    nav: { ghar: "ಮನೆ", yaadein: "ನೆನಪುಗಳು", calls: "ಕರೆಗಳು", family: "ಕುಟುಂಬ", recordAria: "ಧ್ವನಿ ಸಂದೇಶ ರೆಕಾರ್ಡ್ ಮಾಡಿ" },
    home: {
      familyRadio: "ಕುಟುಂಬ ರೇಡಿಯೋ",
      listenIn: "{lang} ನಲ್ಲಿ ಕೇಳಿ",
      openRadio: "ರೇಡಿಯೋ ತೆರೆಯಿರಿ",
      original: "ಮೂಲ ಧ್ವನಿ",
      sendNote: "ಸಂದೇಶ ಕಳುಹಿಸಿ",
      addMemory: "ನೆನಪು ಸೇರಿಸಿ",
      planCall: "ಕರೆ ಯೋಜಿಸಿ",
      seeRecipe: "ರೆಸಿಪಿ ನೋಡಿ",
      askDadi: "ಅಜ್ಜಿಯನ್ನು ಕೇಳಿ",
      latestFromHome: "ಮನೆಯ ಇತ್ತೀಚಿನ ಸುದ್ದಿಗಳು",
      switchPerson: "ಸದಸ್ಯರನ್ನು ಬದಲಿಸಿ",
      demoSuffix: "ಡೆಮೊ",
      pickleTitle: "ಅಜ್ಜಿಯ ಮಾವಿನಕಾಯಿ ಉಪ್ಪಿನಕಾಯಿ",
      pickleQuestion: "ಮಸಾಲೆ ಯಾವಾಗ ಹಾಕಬೇಕು?",
      emptyFeed: "ಇನ್ನೂ ಯಾವುದೇ ಸುದ್ದಿ ಇಲ್ಲ. ಮೊದಲ ಸಂದೇಶ ಕಳುಹಿಸಿ.",
    },
    language: {
      myLanguage: "ನನ್ನ ಭಾಷೆ",
      chooseLanguage: "ಭಾಷೆ ಆಯ್ಕೆಮಾಡಿ",
      searchPlaceholder: "ಭಾಷೆ ಹುಡುಕಿ (ಉದಾ. Kannada, Hindi)",
      listenOverride: "ಬೇರೆ ಭಾಷೆಯಲ್ಲಿ ಕೇಳಿ",
      useAsDefault: "ಇದನ್ನು ನನ್ನ ಮುಖ್ಯ ಭಾಷೆಯನ್ನಾಗಿ ಮಾಡಿ",
      noMatches: "ಹೊಂದುವ ಭಾಷೆ ಸಿಗಲಿಲ್ಲ.",
      close: "ಮುಚ್ಚಿ",
      savedToast: "ಭಾಷೆಯನ್ನು {lang} ಗೆ ಬದಲಿಸಲಾಗಿದೆ",
    },
    dadi: {
      listenFamily: "ಕುಟುಂಬದ ಸುದ್ದಿ ಕೇಳಿ",
      reply: "ಉತ್ತರಿಸಿ",
      memories: "ನೆನಪುಗಳು",
      whatToAsk: "ಏನು ಕೇಳಬೇಕು?",
      exitSimple: "ಸರಳ ನೋಟದಿಂದ ಹೊರಬನ್ನಿ",
      noNotes: "ಹೊಸ ಸುದ್ದಿಗಳು ಇನ್ನೂ ಇಲ್ಲ.",
    },
    common: {
      back: "ಹಿಂದಕ್ಕೆ",
      cancel: "ರದ್ದು",
      save: "ಉಳಿಸಿ",
      done: "ಮುಗಿಯಿತು",
      loading: "ಲೋಡ್ ಆಗುತ್ತಿದೆ…",
      tryAgain: "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ",
      aiNarration: "AI ಧ್ವನಿ",
      originalRecording: "ಮೂಲ ರೆಕಾರ್ಡಿಂಗ್",
      demoNote: "ಡೆಮೊ ಮಾತ್ರ · ರೀಲೋಡ್ ಮಾಡಿದರೆ ಅಳಿಸುತ್ತದೆ",
    },
  },
  "ml-IN": {
    nav: { ghar: "വീട്", yaadein: "ഓർമ്മകൾ", calls: "കോളുകൾ", family: "കുടുംബം", recordAria: "ശബ്ദ സന്ദേശം റെക്കോർഡ് ചെയ്യുക" },
    home: {
      familyRadio: "കുടുംബ റേഡിയോ",
      listenIn: "{lang}-ൽ കേൾക്കുക",
      openRadio: "റേഡിയോ തുറക്കുക",
      original: "യഥാർത്ഥ ശബ്ദം",
      sendNote: "സന്ദേശം അയക്കുക",
      addMemory: "ഓർമ്മ ചേർക്കുക",
      planCall: "കോൾ ആസൂത്രണം ചെയ്യുക",
      seeRecipe: "പാചകക്കുറിപ്പ് കാണുക",
      askDadi: "മുത്തശ്ശിയോട് ചോദിക്കുക",
      latestFromHome: "വീട്ടിലെ പുതിയ വിശേഷങ്ങൾ",
      switchPerson: "ആളെ മാറ്റുക",
      demoSuffix: "ഡെമോ",
      pickleTitle: "മുത്തശ്ശിയുടെ മാങ്ങാ അച്ചാർ",
      pickleQuestion: "മസാല എപ്പോഴാണ് ചേർക്കേണ്ടത്?",
      emptyFeed: "ഇതുവരെ വിശേഷങ്ങൾ ഒന്നുമില്ല. ആദ്യത്തെ സന്ദേശം അയക്കുക.",
    },
    language: {
      myLanguage: "എന്റെ ഭാഷ",
      chooseLanguage: "ഭാഷ തിരഞ്ഞെടുക്കുക",
      searchPlaceholder: "ഭാഷ തിരയുക (ഉദാ. Malayalam, Hindi)",
      listenOverride: "മറ്റൊരു ഭാഷയിൽ കേൾക്കുക",
      useAsDefault: "ഇത് എന്റെ പ്രധാന ഭാഷയാക്കുക",
      noMatches: "പൊരുത്തപ്പെടുന്ന ഭാഷ ലഭിച്ചില്ല.",
      close: "അടയ്ക്കുക",
      savedToast: "ഭാഷ {lang} ആക്കി മാറ്റി",
    },
    dadi: {
      listenFamily: "കുടുംബ വിശേഷങ്ങൾ കേൾക്കുക",
      reply: "മറുപടി അയക്കുക",
      memories: "ഓർമ്മകൾ",
      whatToAsk: "എന്ത് ചോദിക്കാം?",
      exitSimple: "ലളിതമായ കാഴ്ചയിൽ നിന്ന് പുറത്തുകടക്കുക",
      noNotes: "പുതിയ സന്ദേശങ്ങൾ ഇതുവരെ ഇല്ല.",
    },
    common: {
      back: "പിന്നിലേക്ക്",
      cancel: "റദ്ദാക്കുക",
      save: "സേവ് ചെയ്യുക",
      done: "കഴിഞ്ഞു",
      loading: "ലോഡ് ചെയ്യുന്നു…",
      tryAgain: "വീണ്ടും ശ്രമിക്കുക",
      aiNarration: "AI ശബ്ദം",
      originalRecording: "യഥാർത്ഥ റെക്കോർഡിംഗ്",
      demoNote: "ഡെമോ മാത്രം · റീലോഡിൽ നീക്കം ചെയ്യും",
    },
  },
  "mr-IN": {
    nav: { ghar: "घर", yaadein: "आठवणी", calls: "कॉल", family: "कुटुंब", recordAria: "आवाज संदेश रेकॉर्ड करा" },
    home: {
      familyRadio: "कौटुंबिक रेडिओ",
      listenIn: "{lang} मध्ये ऐका",
      openRadio: "रेडिओ उघडा",
      original: "मूळ आवाज",
      sendNote: "संदेश पाठवा",
      addMemory: "आठवण जोडा",
      planCall: "कॉल ठरवा",
      seeRecipe: "रेसिपी पहा",
      askDadi: "आजीला विचारा",
      latestFromHome: "घरच्या ताज्या बातम्या",
      switchPerson: "व्यक्ती बदला",
      demoSuffix: "डेमो",
      pickleTitle: "आजीचे आंब्याचे लोणचे",
      pickleQuestion: "मसाला कधी घालायचा?",
      emptyFeed: "अजून कोणताही संदेश नाही. पहिला संदेश पाठवा.",
    },
    language: {
      myLanguage: "माझी भाषा",
      chooseLanguage: "भाषा निवडा",
      searchPlaceholder: "भाषा शोधा (उदा. Marathi, Hindi, Bangla)",
      listenOverride: "दुसऱ्या भाषेत ऐका",
      useAsDefault: "ही माझी मुख्य भाषा करा",
      noMatches: "जुळणारी भाषा सापडली नाही.",
      close: "बंद करा",
      savedToast: "भाषा {lang} निवडली गेली",
    },
    dadi: {
      listenFamily: "घरच्या बातम्या ऐका",
      reply: "उत्तर पाठवा",
      memories: "आठवणी",
      whatToAsk: "काय विचारू?",
      exitSimple: "सोप्या दृश्यातून बाहेर पडा",
      noNotes: "अजून नवीन संदेश नाहीत.",
    },
    common: {
      back: "मागे",
      cancel: "रद्द करा",
      save: "जतन करा",
      done: "झाले",
      loading: "लोड होत आहे…",
      tryAgain: "पुन्हा प्रयत्न करा",
      aiNarration: "AI आवाज",
      originalRecording: "मूळ रेकॉर्डिंग",
      demoNote: "फक्त डेमो · रीलोड केल्यावर जाईल",
    },
  },
  "gu-IN": {
    nav: { ghar: "ઘર", yaadein: "યાદો", calls: "કોલ", family: "પરિવાર", recordAria: "વોઈસ નોટ રેકોર્ડ કરો" },
    home: {
      familyRadio: "પરિવાર રેડિયો",
      listenIn: "{lang}માં સાંભળો",
      openRadio: "રેડિયો ખોલો",
      original: "મૂળ અવાજ",
      sendNote: "સંદેશ મોકલો",
      addMemory: "યાદ ઉમેરો",
      planCall: "કોલ નક્કી કરો",
      seeRecipe: "રેસીપી જુઓ",
      askDadi: "દાદીને પૂછો",
      latestFromHome: "ઘરના તાજા સમાચાર",
      switchPerson: "વ્યક્તિ બદલો",
      demoSuffix: "ડેમો",
      pickleTitle: "દાદીનું કેરીનું અથાણું",
      pickleQuestion: "મસાલો ક્યારે નાખવાનો?",
      emptyFeed: "હજી કોઈ સંદેશ નથી. પહેલો સંદેશ મોકલો.",
    },
    language: {
      myLanguage: "મારી ભાષા",
      chooseLanguage: "ભાષા પસંદ કરો",
      searchPlaceholder: "ભાષા શોધો (દા.ત. Gujarati, Hindi)",
      listenOverride: "બીજી ભાષામાં સાંભળો",
      useAsDefault: "આને મારી મુખ્ય ભાષા બનાવો",
      noMatches: "કોઈ મળતી ભાષા મળી નથી.",
      close: "બંધ કરો",
      savedToast: "ભાષા {lang} પસંદ થઈ",
    },
    dadi: {
      listenFamily: "ઘરના સમાચાર સાંભળો",
      reply: "જવાબ મોકલો",
      memories: "યાદો",
      whatToAsk: "શું પૂછું?",
      exitSimple: "સરળ દેખાવમાંથી બહાર આવો",
      noNotes: "હજી કોઈ નવો સંદેશ નથી.",
    },
    common: {
      back: "પાછા",
      cancel: "રદ કરો",
      save: "સાચવો",
      done: "થઈ ગયું",
      loading: "લોડ થઈ રહ્યું છે…",
      tryAgain: "ફરી પ્રયાસ કરો",
      aiNarration: "AI અવાજ",
      originalRecording: "મૂળ રેકોર્ડિંગ",
      demoNote: "ફક્ત ડેમો · રીલોડ પર ભૂંસાઈ જશે",
    },
  },
  "pa-IN": {
    nav: { ghar: "ਘਰ", yaadein: "ਯਾਦਾਂ", calls: "ਕਾਲਾਂ", family: "ਪਰਿਵਾਰ", recordAria: "ਵੌਇਸ ਨੋਟ ਰਿਕਾਰਡ ਕਰੋ" },
    home: {
      familyRadio: "ਪਰਿਵਾਰ ਰੇਡੀਓ",
      listenIn: "{lang} ਵਿੱਚ ਸੁਣੋ",
      openRadio: "ਰੇਡੀਓ ਖੋਲ੍ਹੋ",
      original: "ਅਸਲ ਆਵਾਜ਼",
      sendNote: "ਸੁਨੇਹਾ ਭੇਜੋ",
      addMemory: "ਯਾਦ ਜੋੜੋ",
      planCall: "ਕਾਲ ਤੈਅ ਕਰੋ",
      seeRecipe: "ਰੈਸਿਪੀ ਦੇਖੋ",
      askDadi: "ਦਾਦੀ ਜੀ ਨੂੰ ਪੁੱਛੋ",
      latestFromHome: "ਘਰ ਦੀਆਂ ਤਾਜ਼ੀਆਂ ਖ਼ਬਰਾਂ",
      switchPerson: "ਮੈਂਬਰ ਬਦਲੋ",
      demoSuffix: "ਡੈਮੋ",
      pickleTitle: "ਦਾਦੀ ਜੀ ਦਾ ਅੰਬ ਦਾ ਅਚਾਰ",
      pickleQuestion: "ਮਸਾਲਾ ਕਦੋਂ ਪਾਉਣਾ ਹੈ?",
      emptyFeed: "ਅਜੇ ਕੋਈ ਸੁਨੇਹਾ ਨਹੀਂ ਹੈ। ਪਹਿਲਾ ਸੁਨੇਹਾ ਭੇਜੋ।",
    },
    language: {
      myLanguage: "ਮੇਰੀ ਭਾਸ਼ਾ",
      chooseLanguage: "ਭਾਸ਼ਾ ਚੁਣੋ",
      searchPlaceholder: "ਭਾਸ਼ਾ ਲੱਭੋ (ਜਿਵੇਂ Punjabi, Hindi)",
      listenOverride: "ਹੋਰ ਭਾਸ਼ਾ ਵਿੱਚ ਸੁਣੋ",
      useAsDefault: "ਇਸਨੂੰ ਮੇਰੀ ਮੁੱਖ ਭਾਸ਼ਾ ਬਣਾਓ",
      noMatches: "ਕੋਈ ਮਿਲਦੀ ਭਾਸ਼ਾ ਨਹੀਂ ਮਿਲੀ।",
      close: "ਬੰਦ ਕਰੋ",
      savedToast: "ਭਾਸ਼ਾ {lang} ਚੁਣੀ ਗਈ",
    },
    dadi: {
      listenFamily: "ਪਰਿਵਾਰ ਦੀ ਖ਼ਬਰ ਸੁਣੋ",
      reply: "ਜਵਾਬ ਭੇਜੋ",
      memories: "ਯਾਦਾਂ",
      whatToAsk: "ਕੀ ਪੁੱਛਾਂ?",
      exitSimple: "ਆਸਾਨ ਵਿਊ ਤੋਂ ਬਾਹਰ ਆਓ",
      noNotes: "ਅਜੇ ਕੋਈ ਨਵਾਂ ਸੁਨੇਹਾ ਨਹੀਂ ਹੈ।",
    },
    common: {
      back: "ਪਿੱਛੇ",
      cancel: "ਰੱਦ ਕਰੋ",
      save: "ਸੰਭਾਲੋ",
      done: "ਹੋ ਗਿਆ",
      loading: "ਲੋਡ ਹੋ ਰਿਹਾ ਹੈ…",
      tryAgain: "ਫਿਰ ਕੋਸ਼ਿਸ਼ ਕਰੋ",
      aiNarration: "AI ਆਵਾਜ਼",
      originalRecording: "ਅਸਲ ਰਿਕਾਰਡਿੰਗ",
      demoNote: "ਸਿਰਫ਼ ਡੈਮੋ · ਰੀਲੋਡ ਤੇ ਮਿਟ ਜਾਵੇਗਾ",
    },
  },
  "or-IN": {
    nav: { ghar: "ଘର", yaadein: "ସ୍ମୃତି", calls: "କଲ୍", family: "ପରିବାର", recordAria: "ଭଏସ୍ ନୋଟ୍ ରେକର୍ଡ କରନ୍ତୁ" },
    home: {
      familyRadio: "ପରିବାର ରେଡିଓ",
      listenIn: "{lang}ରେ ଶୁଣନ୍ତୁ",
      openRadio: "ରେଡିଓ ଖୋଲନ୍ତୁ",
      original: "ମୂଳ ସ୍ୱର",
      sendNote: "ବାର୍ତ୍ତା ପଠାନ୍ତୁ",
      addMemory: "ସ୍ମୃତି ଯୋଡ଼ନ୍ତୁ",
      planCall: "କଲ୍ ଯୋଜନା କରନ୍ତୁ",
      seeRecipe: "ରେସିପି ଦେଖନ୍ତୁ",
      askDadi: "ଜେଜେମାଙ୍କୁ ପଚାରନ୍ତୁ",
      latestFromHome: "ଘରର ତାଜା ଖବର",
      switchPerson: "ସଦସ୍ୟ ବଦଳାନ୍ତୁ",
      demoSuffix: "ଡେମୋ",
      pickleTitle: "ଜେଜେମାଙ୍କ ଆମ୍ବ ଆଚାର",
      pickleQuestion: "ମସଲା କେବେ ପକାଇବା?",
      emptyFeed: "ଏପର୍ଯ୍ୟନ୍ତ କୌଣସି ଖବର ନାହିଁ। ପ୍ରଥମ ବାର୍ତ୍ତା ପଠାନ୍ତୁ।",
    },
    language: {
      myLanguage: "ମୋ ଭାଷା",
      chooseLanguage: "ଭାଷା ବାଛନ୍ତୁ",
      searchPlaceholder: "ଭାଷା ଖୋଜନ୍ତୁ (ଯେପରି Odia, Oriya, Hindi)",
      listenOverride: "ଅନ୍ୟ ଭାଷାରେ ଶୁଣନ୍ତୁ",
      useAsDefault: "ଏହାକୁ ମୋର ମୁଖ୍ୟ ଭାଷା କରନ୍ତୁ",
      noMatches: "କୌଣସି ଭାଷା ମିଳିଲା ନାହିଁ।",
      close: "ବନ୍ଦ କରନ୍ତୁ",
      savedToast: "ଭାଷା {lang} ଚୟନ ହେଲା",
    },
    dadi: {
      listenFamily: "ପରିବାରର ଖବର ଶୁଣନ୍ତୁ",
      reply: "ଉତ୍ତର ଦିଅନ୍ତୁ",
      memories: "ସ୍ମୃତି",
      whatToAsk: "କଣ ପଚାରିବି?",
      exitSimple: "ସରଳ ଭ୍ୟୁରୁ ବାହାରନ୍ତୁ",
      noNotes: "ଏପର୍ଯ୍ୟନ୍ତ ନୂଆ ଖବର ନାହିଁ।",
    },
    common: {
      back: "ପଛକୁ",
      cancel: "ବାତିଲ",
      save: "ସାଇତନ୍ତୁ",
      done: "ସମ୍ପୂର୍ଣ୍ଣ",
      loading: "ଲୋଡ୍ ହେଉଛି…",
      tryAgain: "ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ",
      aiNarration: "AI ସ୍ୱର",
      originalRecording: "ମୂଳ ରେକର୍ଡିଂ",
      demoNote: "କେବଳ ଡେମୋ · ରିଲୋଡ୍ କଲେ ଯିବ",
    },
  },
};

export function getUiCatalog(locale: SupportedLocale): UiCatalog {
  return UI_CATALOGS[locale] ?? UI_CATALOGS["en-IN"];
}

export function interpolate(
  template: string,
  vars: Record<string, string | number>
): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : `{${key}}`
  );
}
