import type { FamilyMember, FamilyNote, StoredEdition, SupportedLocale } from "./contracts";

export const SANDBOX_FAMILY_ID = "sharma-sandbox";
export const SANDBOX_FAMILY_NAME = "Sharma family";

export const SHARMA_MEMBERS: Record<FamilyMember["id"], FamilyMember> = {
  rohan: {
    id: "rohan",
    name: "Rohan",
    hindiName: "रोहन",
    role: "Grandson · Bengaluru",
    locale: "en-IN",
    simpleView: false,
    avatarBg: "#F3D999",
    skinTone: "#B67A51",
    shirtColor: "#1F5D4E",
    hairStyle: "short",
  },
  dadi: {
    id: "dadi",
    name: "Dadi",
    hindiName: "दादी",
    role: "Grandmother · Jaipur",
    locale: "hi-IN",
    simpleView: true,
    avatarBg: "#F1D5BD",
    skinTone: "#BA8159",
    shirtColor: "#A63B25",
    hairStyle: "bun",
  },
  anjali: {
    id: "anjali",
    name: "Anjali",
    hindiName: "अंजलि",
    role: "Sister · Delhi",
    locale: "en-IN",
    simpleView: false,
    avatarBg: "#D8E1CC",
    skinTone: "#C5895F",
    shirtColor: "#C15A38",
    hairStyle: "ponytail",
  },
  papa: {
    id: "papa",
    name: "Papa",
    hindiName: "पापा",
    role: "Father · Jaipur",
    locale: "en-IN",
    simpleView: false,
    avatarBg: "#CBE0DC",
    skinTone: "#9C6540",
    shirtColor: "#CA8D2A",
    hairStyle: "mustache",
  },
};

export const REFERENCE_ROHAN_NOTE =
  "Dadi, I might come home on Friday. My ticket isn’t confirmed yet. Can we make your mango pickle together?";

export function createInitialSampleNotes(): FamilyNote[] {
  const now = new Date();
  const anjaliTime = new Date(now);
  anjaliTime.setHours(8, 10, 0, 0);
  const papaTime = new Date(now);
  papaTime.setDate(papaTime.getDate() - 1);
  papaTime.setHours(18, 25, 0, 0);

  return [
    {
      id: "note-sample-rohan",
      familyId: SANDBOX_FAMILY_ID,
      authorId: "rohan",
      recipientId: "dadi",
      authorName: "Rohan",
      locale: "en-IN",
      transcript: REFERENCE_ROHAN_NOTE,
      originalTranscript: REFERENCE_ROHAN_NOTE,
      edited: false,
      durationSec: 12,
      createdAt: now.toISOString(),
      isSample: true,
      source: "sample",
      summaryLine: "Might visit Friday; ticket still pending.",
    },
    {
      id: "note-sample-anjali",
      familyId: SANDBOX_FAMILY_ID,
      authorId: "anjali",
      authorName: "Anjali",
      locale: "en-IN",
      transcript: "I found Dadi’s old ceramic pickle jar on the top shelf. It is clean and ready.",
      originalTranscript:
        "I found Dadi’s old ceramic pickle jar on the top shelf. It is clean and ready.",
      edited: false,
      durationSec: 9,
      createdAt: anjaliTime.toISOString(),
      isSample: true,
      source: "sample",
      summaryLine: "I found Dadi’s old pickle jar.",
    },
    {
      id: "note-sample-papa",
      familyId: SANDBOX_FAMILY_ID,
      authorId: "papa",
      authorName: "Papa",
      locale: "en-IN",
      transcript: "Brought fresh raw mangoes from the morning market for the pickle.",
      originalTranscript: "Brought fresh raw mangoes from the morning market for the pickle.",
      edited: false,
      durationSec: 8,
      createdAt: papaTime.toISOString(),
      isSample: true,
      source: "sample",
      summaryLine: "Fresh mangoes from the market.",
    },
  ];
}

const SAMPLE_BULLETIN_BY_LOCALE: Record<
  SupportedLocale,
  { headline: string; spokenScript: string; certaintyNote: string }
> = {
  "en-IN": {
    headline: "Rohan might come home on Friday.",
    spokenScript:
      "Namaste from Ghar ki khabar. Rohan says he might come home on Friday, though his ticket isn’t confirmed yet. He wants to make Dadi’s mango pickle together. Anjali found the old pickle jar, and Papa brought fresh mangoes from the market.",
    certaintyNote: "“Might” stays in the bulletin. The ticket is still pending.",
  },
  "hi-IN": {
    headline: "रोहन शायद शुक्रवार को घर आ सकता है।",
    spokenScript:
      "घर की ख़बर में नमस्ते। रोहन ने कहा है कि वह शायद शुक्रवार को घर आ सकता है, लेकिन टिकट अभी पक्का नहीं है। वह दादी के साथ आम का अचार बनाना चाहता है। अंजलि को पुराना मर्तबान मिल गया है और पापा बाज़ार से ताज़े आम लाए हैं।",
    certaintyNote: "“शायद” वैसे ही रखा गया है। टिकट अभी पक्का नहीं है।",
  },
  "bn-IN": {
    headline: "রোহন হয়তো শুক্রবার বাড়ি আসতে পারে।",
    spokenScript:
      "ঘরের খবরে নমস্কার। রোহন বলেছে সে হয়তো শুক্রবার বাড়ি আসতে পারে, তবে টিকিট এখনও নিশ্চিত হয়নি। সে ঠাম্মার সঙ্গে আমের আচার বানাতে চায়। অঞ্জলি পুরোনো বয়ামটা খুঁজে পেয়েছে আর বাবা বাজার থেকে তাজা আম এনেছেন।",
    certaintyNote: "“হয়তো” কথাটা রাখা হয়েছে। টিকিট এখনও নিশ্চিত হয়নি।",
  },
  "ta-IN": {
    headline: "ரோஹன் வெள்ளிக்கிழமை வீட்டிற்கு வரக்கூடும்.",
    spokenScript:
      "குடும்ப செய்திகளில் வணக்கம். ரோஹன் வெள்ளிக்கிழமை வீட்டிற்கு வரக்கூடும் என கூறியுள்ளார், ஆனால் டிக்கெட் இன்னும் உறுதியாகவில்லை. பாட்டியுடன் மாங்காய் ஊறுகாய் செய்ய விரும்புகிறார். அஞ்சலி பழைய ஜாடியைக் கண்டுபிடித்தார், அப்பா புதிய மாங்காய்களை வாங்கியுள்ளார்.",
    certaintyNote: "டிக்கெட் இன்னும் உறுதியாகாததால் “வரக்கூடும்” அப்படியே வைக்கப்பட்டுள்ளது.",
  },
  "te-IN": {
    headline: "రోహన్ శుక్రవారం ఇంటికి రావచ్చు.",
    spokenScript:
      "కుటుంబ వార్తల్లో నమస్కారం. రోహన్ శుక్రవారం ఇంటికి రావచ్చని చెప్పాడు, కానీ టికెట్ ఇంకా నిర్ధారణ కాలేదు. నానమ్మతో కలిసి మామిడికాయ ఊరగాయ చేయాలనుకుంటున్నాడు. అంజలి పాత జాడీని కనుగొంది, నాన్న తాజా మామిడికాయలు తెచ్చారు.",
    certaintyNote: "టికెట్ ఇంకా నిర్ధారణ కానందున “రావచ్చు” అలాగే ఉంచబడింది.",
  },
  "kn-IN": {
    headline: "ರೋಹನ್ ಶುಕ್ರವಾರ ಮನೆಗೆ ಬರಬಹುದು.",
    spokenScript:
      "ಮನೆಯ ಸುದ್ದಿಯಲ್ಲಿ ನಮಸ್ಕಾರ. ರೋಹನ್ ಶುಕ್ರವಾರ ಮನೆಗೆ ಬರಬಹುದು ಎಂದು ಹೇಳಿದ್ದಾನೆ, ಆದರೆ ಟಿಕೆಟ್ ಇನ್ನೂ ಖಚಿತವಾಗಿಲ್ಲ. ಅಜ್ಜಿಯೊಂದಿಗೆ ಮಾವಿನಕಾಯಿ ಉಪ್ಪಿನಕಾಯಿ ಮಾಡಲು ಬಯಸುತ್ತಾನೆ. ಅಂಜಲಿ ಹಳೆಯ ಭರಣಿಯನ್ನು ಹುಡುಕಿದ್ದಾಳೆ, ಅಪ್ಪ ತಾಜಾ ಮಾವಿನಕಾಯಿ ತಂದಿದ್ದಾರೆ.",
    certaintyNote: "ಟಿಕೆಟ್ ಇನ್ನೂ ಖಚಿತವಾಗಿಲ್ಲದ ಕಾರಣ “ಬರಬಹುದು” ಹಾಗೆಯೇ ಉಳಿಸಲಾಗಿದೆ.",
  },
  "ml-IN": {
    headline: "രോഹൻ വെള്ളിയാഴ്ച വീട്ടിൽ വന്നേക്കാം.",
    spokenScript:
      "വീട്ടിലെ വിശേഷങ്ങളിൽ നമസ്കാരം. രോഹൻ വെള്ളിയാഴ്ച വീട്ടിൽ വന്നേക്കാമെന്ന് പറഞ്ഞു, പക്ഷേ ടിക്കറ്റ് ഇതുവരെ ഉറപ്പായിട്ടില്ല. മുത്തശ്ശിയോടൊപ്പം മാങ്ങാ അച്ചാർ ഇടാൻ ആഗ്രഹിക്കുന്നു. അഞ്ജലി പഴയ ഭരണി കണ്ടെത്തി, അച്ഛൻ പുതിയ മാങ്ങകൾ വാങ്ങി.",
    certaintyNote: "ടിക്കറ്റ് ഉറപ്പാകാത്തതിനാൽ “വന്നേക്കാം” നിലനിർത്തിയിട്ടുണ്ട്.",
  },
  "mr-IN": {
    headline: "रोहन कदाचित शुक्रवारी घरी येऊ शकतो.",
    spokenScript:
      "घरच्या बातम्यांमध्ये नमस्कार. रोहन म्हणाला आहे की तो कदाचित शुक्रवारी घरी येऊ शकतो, पण तिकीट अजून पक्के झालेले नाही. त्याला आजीसोबत आंब्याचे लोणचे बनवायचे आहे. अंजलीला जुनी बरणी सापडली आहे आणि बाबा ताजे आंबे घेऊन आले आहेत.",
    certaintyNote: "“कदाचित” तसेच ठेवले आहे. तिकीट अजून पक्के नाही.",
  },
  "gu-IN": {
    headline: "રોહન કદાચ શુક્રવારે ઘરે આવી શકે છે.",
    spokenScript:
      "ઘરના સમાચારમાં નમસ્તે. રોહને કહ્યું છે કે તે કદાચ શુક્રવારે ઘરે આવી શકે છે, પણ ટિકિટ હજી પાક્કી થઈ નથી. તેને દાદી સાથે કેરીનું અથાણું બનાવવું છે. અંજલિને જૂની બરણી મળી છે અને પપ્પા તાજી કેરી લાવ્યા છે.",
    certaintyNote: "“કદાચ” એમ જ રાખ્યું છે. ટિકિટ હજી પાક્કી નથી.",
  },
  "pa-IN": {
    headline: "ਰੋਹਨ ਸ਼ਾਇਦ ਸ਼ੁੱਕਰਵਾਰ ਨੂੰ ਘਰ ਆ ਸਕਦਾ ਹੈ।",
    spokenScript:
      "ਘਰ ਦੀਆਂ ਖ਼ਬਰਾਂ ਵਿੱਚ ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ। ਰੋਹਨ ਨੇ ਕਿਹਾ ਹੈ ਕਿ ਉਹ ਸ਼ਾਇਦ ਸ਼ੁੱਕਰਵਾਰ ਨੂੰ ਘਰ ਆ ਸਕਦਾ ਹੈ, ਪਰ ਟਿਕਟ ਅਜੇ ਪੱਕੀ ਨਹੀਂ ਹੋਈ। ਉਹ ਦਾਦੀ ਜੀ ਨਾਲ ਅੰਬ ਦਾ ਅਚਾਰ ਬਣਾਉਣਾ ਚਾਹੁੰਦਾ ਹੈ। ਅੰਜਲੀ ਨੂੰ ਪੁਰਾਣਾ ਮਰਤਬਾਨ ਮਿਲ ਗਿਆ ਹੈ ਅਤੇ ਪਾਪਾ ਤਾਜ਼ੇ ਅੰਬ ਲਿਆਏ ਹਨ।",
    certaintyNote: "“ਸ਼ਾਇਦ” ਉਸੇ ਤਰ੍ਹਾਂ ਰੱਖਿਆ ਗਿਆ ਹੈ। ਟਿਕਟ ਅਜੇ ਪੱਕੀ ਨਹੀਂ ਹੈ।",
  },
  "or-IN": {
    headline: "ରୋହନ ବୋଧହୁଏ ଶୁକ୍ରବାର ଘରକୁ ଆସିପାରେ।",
    spokenScript:
      "ଘର ଖବରରେ ନମସ୍କାର। ରୋହନ କହିଛି ସେ ବୋଧହୁଏ ଶୁକ୍ରବାର ଘରକୁ ଆସିପାରେ, କିନ୍ତୁ ଟିକେଟ ଏପର୍ଯ୍ୟନ୍ତ ନିଶ୍ଚିତ ହୋଇନାହିଁ। ସେ ଜେଜେମାଙ୍କ ସହ ଆମ୍ବ ଆଚାର ତିଆରି କରିବାକୁ ଚାହୁଁଛି। ଅଞ୍ଜଳି ପୁରୁଣା ବୟାମ ପାଇଛି ଏବଂ ବାପା ତାଜା ଆମ୍ବ ଆଣିଛନ୍ତି।",
    certaintyNote: "“ବୋଧହୁଏ” ସେମିତି ରଖାଯାଇଛି। ଟିକେଟ ଏପର୍ଯ୍ୟନ୍ତ ନିଶ୍ଚିତ ହୋଇନାହିଁ।",
  },
};

export function createLocalizedSampleEdition(locale: SupportedLocale): StoredEdition {
  const copy = SAMPLE_BULLETIN_BY_LOCALE[locale] ?? SAMPLE_BULLETIN_BY_LOCALE["en-IN"];
  return {
    id: `edition-sample-${locale}`,
    familyId: SANDBOX_FAMILY_ID,
    headline: copy.headline,
    spokenScript: copy.spokenScript,
    speaker: "Rohan",
    speakerId: "rohan",
    certainty: "tentative",
    certaintyNote: copy.certaintyNote,
    openDetail: "Dadi, can we make mango pickle together if my ticket comes through?",
    suggestedQuestion: "Dadi, can we make mango pickle together if my ticket comes through?",
    sourceIds: ["note-sample-rohan", "note-sample-anjali", "note-sample-papa"],
    languageCode: locale,
    sourceRevisions: ["note-sample-rohan"],
    createdAt: new Date().toISOString(),
    isLiveModel: false,
    isLiveAudio: false,
  };
}

export function createInitialSampleEdition(): StoredEdition {
  return createLocalizedSampleEdition("en-IN");
}

export function formatDisplayDate(date: Date = new Date()): string {
  return date
    .toLocaleDateString("en-IN", {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "Asia/Kolkata",
    })
    .toUpperCase();
}

export function formatRelativeNoteTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Today";
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (sameDay) {
    return date
      .toLocaleTimeString("en-IN", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
        timeZone: "Asia/Kolkata",
      })
      .toLowerCase();
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();

  if (isYesterday) return "Yesterday";

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });
}

export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function getTimeAwareGreeting(
  name: string,
  hindiName: string,
  locale: SupportedLocale,
  date: Date = new Date()
): string {
  const hour = date.getHours();
  if (locale === "hi-IN") {
    if (hour >= 4 && hour < 12) return `सुप्रभात ${hindiName}`;
    if (hour >= 12 && hour < 17) return `नमस्ते ${hindiName}`;
    return `शुभ संध्या ${hindiName}`;
  }
  if (hour >= 4 && hour < 12) return `Good morning, ${name}`;
  if (hour >= 12 && hour < 17) return `Good afternoon, ${name}`;
  return `Good evening, ${name}`;
}
